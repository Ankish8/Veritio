/**
 * The interviewer. Code decides what happens next. The AI model only judges one
 * answer and writes one line, so a failing model never stops an interview.
 */

import { checkLine, type LineKind } from './check-line'
import { CLOSING_ID, MAX_FOLLOW_UPS, type GuideQuestion, type InterviewGuide } from './guide'
import { LINES } from './lines'
import { asideMessages, checkInMessages, judgeMessages, recapMessages, replyMessages, safetyMessages } from './prompt'
import { asksToStop, isInDanger, mayBeInDanger, onlySaysYes, saysGoOn, saysNo, seemsToWantToStop } from './signals'
import {
  hasTimeForFollowUp,
  hasTimeForOptional,
  hasTimeToGoOn,
  hasTimeToWrapUp,
  isOverTime,
  isRunningLate,
  minutesLeft,
  passTime,
  remainingMs,
} from './time'
import type {
  AdvanceInput,
  Channel,
  EndReason,
  InterviewState,
  ModelCall,
  Outcome,
  QuestionProgress,
  Step,
  Trace,
  Turn,
  TurnKind,
} from './types'
import { isAnswer, readNeedsHelp, readText, readVerdict, readWish, type Verdict, type Wish } from './verdict'
import { countWords, endsWithQuestion, similarity, withFullStop } from './words'

/** Times per question we answer something they ask. */
const MAX_CLARIFICATIONS = 2
/** Times per question they can ask for a moment, or to hear it again. High, because patience matters more than speed. */
const MAX_PAUSES = 4
/** Times per question we lead them back or ask them to say it again. */
const MAX_RETRIES = 1
/** Times they can reply when we ask if they want to go on, before an unclear reply ends the interview. */
const MAX_CHECK_IN_REPLIES = 2
/** Times per interview we fall back on the same fixed follow-up. */
const MAX_SAME_FOLLOW_UP = 2
/** Up to this length a follow-up leans on what was just said, so "What happened next?" may come back later. */
const SHORT_FOLLOW_UP_WORDS = 5
/** The longest one step waits for the model, however often it asks. */
const MODEL_LIMIT_MS = 8_000

/** One step in the making. Holds copies, so the caller's data never changes. */
interface Draft {
  guide: InterviewGuide
  state: InterviewState
  earlier: readonly Turn[]
  turns: Turn[]
  trace: Trace | null
  complete: ModelCall
  completeSafety: ModelCall
}

/** The welcome and the first question. */
export function startInterview(guide: InterviewGuide, channel: Channel, now: number): Step {
  const draft: Draft = {
    guide,
    state: {
      version: 1,
      channel,
      status: 'active',
      endReason: null,
      currentId: null,
      progress: Object.fromEntries(guide.questions.map(({ id }) => [id, newProgress()])),
      checkingIn: false,
      activeMs: 0,
      lastEventAt: now,
      silences: 0,
      timeNoteGiven: false,
      revision: 0,
    },
    earlier: [],
    turns: [],
    trace: null,
    complete: async () => '',
    completeSafety: async () => '',
  }
  say(draft, 'welcome', [LINES[guide.language].welcome, guide.welcome].filter(Boolean).join(' '))
  ask(draft, guide.questions[0])
  return finish(draft)
}

/** What the interviewer says after one thing the participant did. */
export async function advance({ guide, state, turns, event, now, complete, completeSafety = complete }: AdvanceInput): Promise<Step> {
  if (state.status === 'ended' || (state.status === 'paused' && event.type === 'silence')) {
    return { state, turns: [], show: null, trace: null }
  }
  if (!startedWith(guide, state)) throw new Error('This interview was started with a different guide')

  const draft: Draft = {
    guide,
    state: structuredClone(state),
    earlier: turns,
    turns: [],
    trace: null,
    complete: withinLimit(complete),
    completeSafety: withinLimit(completeSafety),
  }
  passTime(draft.state, event, now)
  if (event.type !== 'silence') draft.state.silences = 0
  draft.state.status = 'active'

  if (isOverTime(guide, draft.state) && event.type !== 'answer' && event.type !== 'end') {
    await moveOn(draft, 'no_time')
    return finish(draft)
  }

  switch (event.type) {
    case 'answer':
      await takeAnswer(draft, event.text.trim())
      break
    case 'repeat':
      repeatLast(draft)
      break
    case 'skip':
      await moveOn(draft, 'declined')
      break
    case 'silence':
      waitForThem(draft)
      break
    case 'resume':
      say(draft, 'bridge', LINES[guide.language].welcomeBack)
      repeatLast(draft)
      break
    case 'end':
      end(draft, 'participant')
  }
  return finish(draft)
}

async function takeAnswer(draft: Draft, text: string): Promise<void> {
  const { state } = draft
  draft.turns.push({ role: 'participant', kind: 'answer', text, questionId: state.currentId, atMs: state.activeMs })

  const question = currentQuestion(draft)
  if (isInDanger(text)) {
    // Clear words end the interview, unless the model is sure that "I want to die,
    // this app is so slow" is only a way of speaking. Then they decide.
    const meansIt = state.checkingIn || (await askAboutSafety(draft, question, text)) !== false
    return meansIt ? end(draft, 'distress') : checkIn(draft, question)
  }
  if (asksToStop(text)) return end(draft, 'participant')
  if (state.checkingIn) return afterCheckIn(draft, text)

  const [verdict, needsHelp] = await Promise.all([judge(draft, question, text), askAboutSafety(draft, question, text)])
  if (needsHelp ?? mayBeInDanger(text)) {
    // They may be leaving because of it, so nobody asks them to stay.
    return verdict.status === 'stop' ? end(draft, 'distress') : checkIn(draft, question)
  }
  // The model would not say, so this may be painful: don't press for more, and never quote it.
  if (needsHelp === null && ABOUT_THE_ANSWER.includes(verdict.status)) return moveOn(draft, 'unread')

  if (isAnswer(verdict.status)) {
    const progress = state.progress[question.id]
    progress.covered = [...new Set([...progress.covered, ...verdict.covered])].sort((a, b) => a - b)
    for (const id of verdict.later) state.progress[id].touched = true
  }

  const reply = verdict.alsoAsked ? await answerBack(draft, question, verdict) : undefined
  switch (verdict.status) {
    case 'stop':
      return end(draft, 'participant')
    case 'complete':
      return moveOn(draft, 'answered', reply)
    case 'declined':
    case 'unread':
      return moveOn(draft, verdict.status)
    case 'partial':
      return followUp(draft, question, verdict.line, reply) ? undefined : moveOn(draft, 'partly', reply)
    case 'thinking':
    case 'repeat':
      return giveTime(draft, question, verdict)
    case 'about_study':
    case 'question':
      return clarify(draft, question, verdict)
    case 'off_topic':
    case 'unclear':
      return tryAgain(draft, question, verdict)
  }
}

/** Readings that say something about what they told us, not about what they need. */
const ABOUT_THE_ANSWER: readonly string[] = ['complete', 'partial', 'declined', 'off_topic', 'unclear']

/**
 * Might they need help? Asked on its own, because a model that has to judge ten
 * things at once overlooks this one. Null when it could not or would not say.
 */
async function askAboutSafety(draft: Draft, question: GuideQuestion, answer: string): Promise<boolean | null> {
  if (countWords(answer) === 0 || onlySaysYes(answer)) return false
  try {
    return readNeedsHelp(await draft.completeSafety(safetyMessages(question, answer)))
  } catch {
    return null
  }
}

/** Says where to find help and lets them decide. If we were wrong, it only costs them one question. */
function checkIn(draft: Draft, question: GuideQuestion): void {
  const { guide, state } = draft
  // There is nothing left to go on with.
  if (question.id === CLOSING_ID || !hasTimeToGoOn(guide, state)) return end(draft, 'distress')
  state.checkingIn = true
  state.progress[question.id].outcome = 'sensitive'
  say(draft, 'check_in', `${LINES[guide.language].unread} ${offerHelp(guide)}`)
}

function offerHelp({ language, helpMessage }: InterviewGuide): string {
  const { help, goOn } = LINES[language]
  return `${withFullStop(helpMessage || help)} ${goOn}`
}

async function afterCheckIn(draft: Draft, text: string): Promise<void> {
  const { guide, state } = draft
  const here = said(draft).filter(({ questionId }) => questionId === state.currentId)
  // Without what they said before we asked, because the model never sees that again.
  const sinceWeAsked = here.slice(here.findIndex(({ kind }) => kind === 'check_in'))
  const wish = await readTheirWish(draft, text, sinceWeAsked)
  if (wish === 'go_on') return moveOn(draft, 'sensitive')
  if (wish === 'stop') return end(draft, 'participant')
  const replies = sinceWeAsked.filter(({ role }) => role === 'participant').length
  if (wish === 'unclear' && replies < MAX_CHECK_IN_REPLIES) return say(draft, 'check_in', offerHelp(guide))
  end(draft, 'distress')
}

async function readTheirWish(draft: Draft, text: string, sinceWeAsked: Turn[]): Promise<Wish> {
  if (saysGoOn(text)) return 'go_on'
  if (saysNo(text)) return 'stop'
  try {
    const wish = readWish(await draft.completeSafety(checkInMessages(sinceWeAsked)))
    if (wish) return wish
  } catch {
    // The word lists decide instead.
  }
  if (mayBeInDanger(text)) return 'danger'
  return seemsToWantToStop(text) ? 'stop' : 'unclear'
}

async function judge(draft: Draft, question: GuideQuestion, answer: string): Promise<Verdict> {
  const { guide, state } = draft
  const later = guide.questions.filter(({ id }) => id !== question.id && state.progress[id].outcome === null)
  let verdict: Verdict | null = null
  if (countWords(answer) > 0) {
    try {
      const reply = await draft.complete(
        judgeMessages({ guide, state, turns: said(draft), question, later, mayFollowUp: mayFollowUp(draft, question) })
      )
      verdict = readVerdict(reply, question.covers.length, later.map(({ id }) => id))
    } catch {
      // The interview goes on without the model.
    }
  }
  verdict ??= judgeWithoutModel(question, answer)
  draft.trace = { status: verdict.status, note: verdict.note, suggested: verdict.line, rejected: null }
  return verdict
}

/**
 * Never asks for more. The model may be down, but its provider may also have
 * refused to read something painful.
 */
function judgeWithoutModel(question: GuideQuestion, answer: string): Verdict {
  const status = seemsToWantToStop(answer)
    ? 'stop'
    : countWords(answer) === 0
      ? 'unclear'
      : endsWithQuestion(answer)
        ? 'repeat'
        : question.id === CLOSING_ID && onlySaysYes(answer)
          ? 'partial'
          : 'unread'
  return { status, note: 'Judged without the AI model', covered: [], later: [], line: '', alsoAsked: null }
}

function mayFollowUp(draft: Draft, question: GuideQuestion): boolean {
  const { guide, state } = draft
  if (state.progress[question.id].followUps >= MAX_FOLLOW_UPS[question.probing] || saidItAgain(draft)) return false
  // The closing question uses the time that was kept free for it.
  return question.id === CLOSING_ID ? !isOverTime(guide, state) : hasTimeForFollowUp(guide, state, question)
}

/** Whoever says the same thing twice has nothing to add. A short "Yes, it did" may well answer two questions. */
function saidItAgain(draft: Draft): boolean {
  const [before, now] = said(draft)
    .filter(({ kind, questionId }) => kind === 'answer' && questionId === draft.state.currentId)
    .slice(-2)
  return now !== undefined && countWords(now.text) > 3 && similarity(before.text, now.text) === 1
}

/** Returns false when there is nothing left to ask, or no room for it. */
function followUp(draft: Draft, question: GuideQuestion, line: string, reply?: string): boolean {
  if (!mayFollowUp(draft, question)) return false
  const text = usable(draft, 'follow_up', line) ?? fixedFollowUp(draft)
  if (!text) return false
  draft.state.progress[question.id].followUps += 1
  if (reply) say(draft, 'clarification', reply)
  say(draft, 'follow_up', text)
  return true
}

/** The one used least so far, and not yet on this question. */
function fixedFollowUp(draft: Draft): string | undefined {
  const uses = (fixed: string) => said(draft).filter(({ kind, text }) => kind === 'follow_up' && text === fixed)
  return LINES[draft.guide.language].followUps
    .map((text) => ({ text, uses: uses(text) }))
    .filter(({ uses }) => uses.length < MAX_SAME_FOLLOW_UP && !uses.some(({ questionId }) => questionId === draft.state.currentId))
    .sort((a, b) => a.uses.length - b.uses.length)[0]?.text
}

/** They need a moment, or want to hear it again. */
async function giveTime(draft: Draft, question: GuideQuestion, { status }: Verdict): Promise<void> {
  const progress = draft.state.progress[question.id]
  if (progress.pauses >= MAX_PAUSES || isOverTime(draft.guide, draft.state)) return moveOn(draft, 'unclear')
  progress.pauses += 1
  if (status === 'repeat') repeatLast(draft)
  else say(draft, 'nudge', LINES[draft.guide.language].nudges[0])
}

/** "We sell lamps. Are you a real person?" The answer counts, and the question gets a reply. */
async function answerBack(draft: Draft, question: GuideQuestion, { alsoAsked }: Verdict): Promise<string> {
  const reply = alsoAsked === 'question' ? await writeReply(draft, question, 'aside') : null
  return reply ?? LINES[draft.guide.language].passedOn
}

/** They asked something before answering. */
async function clarify(draft: Draft, question: GuideQuestion, { status }: Verdict): Promise<void> {
  const progress = draft.state.progress[question.id]
  const { cannotSay, passedOn } = LINES[draft.guide.language]
  if (progress.clarifications >= MAX_CLARIFICATIONS || isOverTime(draft.guide, draft.state)) {
    // "That's fine, let's move on" is no reply to "What happens with my answers?"
    return moveOn(draft, 'unclear', status === 'about_study' ? passedOn : undefined)
  }
  progress.clarifications += 1

  const answer = status === 'about_study' ? passedOn : await writeReply(draft, question, 'clarification')
  sayAndReturnToQuestion(draft, answer ?? (question.id === CLOSING_ID ? passedOn : cannotSay))
}

async function tryAgain(draft: Draft, question: GuideQuestion, { status }: Verdict): Promise<void> {
  const progress = draft.state.progress[question.id]
  const outcome = status === 'off_topic' ? 'off_topic' : 'unclear'
  // Their last words may be about anything.
  const enough = progress.retries >= MAX_RETRIES || (question.id === CLOSING_ID && outcome === 'off_topic')
  if (enough || isOverTime(draft.guide, draft.state)) return moveOn(draft, outcome)
  progress.retries += 1

  const lines = LINES[draft.guide.language]
  if (outcome === 'unclear') return say(draft, 'ask_again', lines.askAgain[draft.state.channel])
  sayAndReturnToQuestion(draft, (await writeReply(draft, question, 'clarification')) ?? lines.redirect)
}

/** Asked on its own, because the model that judges answers knows the goal and might let it slip. */
async function writeReply(draft: Draft, question: GuideQuestion, kind: 'clarification' | 'aside'): Promise<string | null> {
  const { guide, state } = draft
  const messagesFor = kind === 'aside' ? asideMessages : replyMessages
  try {
    const line = readText(await draft.complete(messagesFor({ guide, state, turns: said(draft), question })), 'line')
    return usable(draft, kind, line)
  } catch {
    return null
  }
}

function sayAndReturnToQuestion(draft: Draft, text: string): void {
  const pending = said(draft)
    .filter(({ kind, questionId }) => questionId === draft.state.currentId && (kind === 'question' || kind === 'follow_up'))
    .at(-1)
  say(draft, 'clarification', text)
  if (endsWithQuestion(text)) return
  if (pending) say(draft, pending.kind, pending.text)
  else say(draft, 'last_word', LINES[draft.guide.language].recapCheck)
}

/** The model's line, if it passes every check. */
function usable(draft: Draft, kind: LineKind, line: string): string | null {
  const { goal, language, questions } = draft.guide
  const checked = checkLine(line, {
    kind,
    language,
    goal,
    covers: questions.flatMap(({ covers }) => covers),
    current: currentQuestion(draft).ask,
    answers: said(draft).filter((turn) => turn.kind === 'answer').map(({ text }) => text),
    questions: askedOrPlanned(draft),
  })
  if (draft.trace) Object.assign(draft.trace, { suggested: line, rejected: checked.ok ? null : checked.problem })
  return checked.ok ? checked.text : null
}

/** What may not be asked again. */
function askedOrPlanned(draft: Draft): string[] {
  const { guide, state } = draft
  const asked = said(draft).filter(
    ({ role, kind, questionId, text }) =>
      role === 'interviewer' &&
      kind !== 'bridge' &&
      kind !== 'recap' &&
      (questionId === state.currentId || countWords(text) > SHORT_FOLLOW_UP_WORDS)
  )
  return [...guide.questions.map(({ ask }) => ask), ...asked.map(({ text }) => text)]
}

/** What a follow-up may end in. There was an answer before it, so the question was partly answered. */
const NO_ANSWER: readonly Outcome[] = ['declined', 'off_topic', 'unclear', 'no_time']

async function moveOn(draft: Draft, reason: Outcome, reply?: string): Promise<void> {
  const { state } = draft
  const question = currentQuestion(draft)
  const outcome = state.checkingIn ? 'sensitive' : reason
  state.checkingIn = false
  const bridge = reply ?? bridgeAfter(draft, outcome)
  const progress = state.progress[question.id]
  progress.outcome = progress.followUps > 0 && NO_ANSWER.includes(outcome) ? 'partly' : outcome
  progress.doneAtMs = state.activeMs

  if (question.id === CLOSING_ID) {
    if (reply || outcome === 'answered' || outcome === 'partly') say(draft, 'bridge', bridge)
    return end(draft, 'completed')
  }
  const next = chooseNext(draft)
  if (!next) return wrapUp(draft, bridge, reply)
  say(draft, 'bridge', bridge)
  ask(draft, next)
}

/** The next question in guide order that still fits. Optional ones may be passed over and asked later. */
function chooseNext({ guide, state }: Draft): GuideQuestion | null {
  const open = guide.questions.filter(({ id }) => state.progress[id].outcome === null)
  for (const { id, required } of open) {
    if (!required && state.progress[id].touched) state.progress[id].outcome = 'already_answered'
  }
  const candidates = open.filter(({ id }) => state.progress[id].outcome === null)
  const next =
    remainingMs(guide, state) > 0
      ? candidates.find((question) => question.required || hasTimeForOptional(guide, state, question))
      : undefined
  if (next) return next

  for (const { id } of candidates) state.progress[id].outcome = 'no_time'
  return null
}

function ask(draft: Draft, question: GuideQuestion): void {
  const { guide, state, earlier } = draft
  const lines = LINES[guide.language]
  const progress = state.progress[question.id]
  const giveTimeNote = earlier.length > 0 && !state.timeNoteGiven && isRunningLate(guide, state)

  state.currentId = question.id
  progress.askedAtMs = state.activeMs
  if (giveTimeNote) {
    state.timeNoteGiven = true
    say(draft, 'bridge', lines.timeNote(minutesLeft(guide, state)))
  }
  if (progress.touched && !said(draft).some(({ text }) => text === lines.touchedOn)) say(draft, 'bridge', lines.touchedOn)
  say(draft, 'question', question.ask)
}

/** Says back what we heard, so they can correct it. */
async function wrapUp(draft: Draft, bridge: string, reply?: string): Promise<void> {
  const { guide, state } = draft
  const missedRequired = guide.questions.some(({ id, required }) => required && state.progress[id].outcome === 'no_time')
  if (missedRequired || !hasTimeToWrapUp(guide, state)) {
    // There is no time for our questions, but theirs still gets its reply.
    if (reply) say(draft, 'bridge', reply)
    return end(draft, missedRequired ? 'time_up' : 'completed')
  }

  state.currentId = CLOSING_ID
  state.progress[CLOSING_ID] = { ...newProgress(), askedAtMs: state.activeMs }
  say(draft, 'bridge', bridge)
  const lines = LINES[guide.language]
  const recap = await writeRecap(draft)
  if (recap) say(draft, 'recap', `${withFullStop(recap)} ${lines.recapCheck}`)
  else say(draft, 'last_word', lines.lastWord)
}

async function writeRecap(draft: Draft): Promise<string | null> {
  const { guide, state } = draft
  const answered = Object.values(state.progress).filter(({ outcome }) => outcome === 'answered' || outcome === 'partly')
  if (answered.length < 2) return null
  try {
    const recap = readText(await draft.complete(recapMessages(guide, state, said(draft))), 'recap')
    return usable(draft, 'recap', recap)
  } catch {
    return null
  }
}

function waitForThem(draft: Draft): void {
  const { state } = draft
  const { nudges, steppedAway } = LINES[draft.guide.language]
  state.silences += 1
  if (state.currentId === CLOSING_ID && state.silences > 1) return end(draft, 'completed')
  // The second one offers to skip the question, which makes no sense after a check-in.
  if (state.silences <= (state.checkingIn ? 1 : nudges.length)) return say(draft, 'nudge', nudges[state.silences - 1])
  state.status = 'paused'
  say(draft, 'nudge', steppedAway)
}

const WORTH_REPEATING: readonly TurnKind[] = ['question', 'follow_up', 'clarification', 'recap', 'last_word', 'check_in']

function repeatLast(draft: Draft): void {
  const last = said(draft)
    .filter(({ kind }) => WORTH_REPEATING.includes(kind))
    .at(-1)
  if (last) say(draft, last.kind, last.text)
}

function end(draft: Draft, why: EndReason): void {
  const { guide, state } = draft
  const lines = LINES[guide.language]
  // Leaving at the closing question is not leaving early: every other one is done.
  const reason = why === 'participant' && state.currentId === CLOSING_ID ? 'completed' : why
  state.status = 'ended'
  state.endReason = reason
  state.currentId = null
  state.checkingIn = false
  if (reason === 'distress') say(draft, 'help', `${lines.stopHere} ${guide.helpMessage || lines.help}`)
  else say(draft, 'goodbye', lines.goodbye[reason])
}

function bridgeAfter(draft: Draft, outcome: Outcome): string {
  const { bridges, letItGo, unread } = LINES[draft.guide.language]
  if (outcome === 'unread') return unread
  if (NO_ANSWER.includes(outcome)) return letItGo
  const used = said(draft).filter(({ kind, text }) => kind === 'bridge' && bridges.includes(text)).length
  return bridges[used % bridges.length]
}

/** The closing question follows the same rules as the others, but is not in the guide. */
function currentQuestion({ guide, state }: Draft): GuideQuestion {
  const { recapCheck } = LINES[guide.language]
  const closing: GuideQuestion = { id: CLOSING_ID, ask: recapCheck, covers: [], required: true, probing: 'light', show: null }
  return guide.questions.find(({ id }) => id === state.currentId) ?? closing
}

/** False when questions were added or removed since the start. */
function startedWith(guide: InterviewGuide, state: InterviewState): boolean {
  const known = Object.keys(state.progress).filter((id) => id !== CLOSING_ID)
  return known.length === guide.questions.length && guide.questions.every(({ id }) => known.includes(id))
}

function newProgress(): QuestionProgress {
  return {
    outcome: null,
    covered: [],
    followUps: 0,
    clarifications: 0,
    pauses: 0,
    retries: 0,
    touched: false,
    askedAtMs: null,
    doneAtMs: null,
  }
}

/** For all calls of one step together. Nobody should wait longer, whatever the model does. */
function withinLimit(complete: ModelCall): ModelCall {
  const deadline = Date.now() + MODEL_LIMIT_MS
  return async (messages) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const tooLate = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('The AI model took too long')), Math.max(0, deadline - Date.now()))
    })
    try {
      return await Promise.race([complete(messages), tooLate])
    } finally {
      clearTimeout(timer)
    }
  }
}

function said({ earlier, turns }: Draft): Turn[] {
  return [...earlier, ...turns]
}

function say({ state, turns }: Draft, kind: TurnKind, text: string): void {
  turns.push({ role: 'interviewer', kind, text, questionId: state.currentId, atMs: state.activeMs })
}

function finish(draft: Draft): Step {
  draft.state.revision += 1
  return { state: draft.state, turns: draft.turns, show: currentQuestion(draft).show, trace: draft.trace }
}
