/**
 * The clock. When time gets short, optional questions go first, then
 * follow-ups. Required questions are kept as long as there is any time left.
 */

import { MAX_FOLLOW_UPS, type GuideQuestion, type InterviewGuide } from './guide'
import type { InterviewEvent, InterviewState } from './types'
import { countWords } from './words'

const WORDS_PER_SECOND = 2.5
const ANSWER_MS = 35_000
const FOLLOW_UP_MS = 45_000
/** Kept free for the recap and the goodbye. */
const WRAP_UP_MS = 60_000
/** With less than this left, go straight to the goodbye. */
const SHORTEST_WRAP_UP_MS = 30_000
/** To finish the question they are on after time runs out. */
const GRACE_MS = 120_000
/** Weight of "everyone talks at the expected pace" until we know better. */
const PACE_PRIOR_MS = 120_000
/** In a call every second counts, up to the longest answer we expect. */
const LONGEST_CALL_GAP_MS = 10 * 60_000
/** In writing, a gap longer than reading, thinking and typing take was a break. */
const THINKING_MS = 60_000
const TYPING_MS_PER_WORD = 2_000

/** Adds the time since the last step, without breaks. */
export function passTime(state: InterviewState, event: InterviewEvent, now: number): void {
  const gap = Math.max(0, now - state.lastEventAt)
  if (state.status === 'active' && event.type !== 'resume') {
    const words = event.type === 'answer' ? countWords(event.text) : 0
    const longest = state.channel === 'voice' ? LONGEST_CALL_GAP_MS : THINKING_MS + words * TYPING_MS_PER_WORD
    state.activeMs += Math.min(gap, longest)
  }
  state.lastEventAt = Math.max(now, state.lastEventAt)
}

/** The question and one answer. */
function minimumMs(question: GuideQuestion): number {
  return (countWords(question.ask) / WORDS_PER_SECOND) * 1000 + ANSWER_MS
}

/** The question, its answer, and the follow-ups it usually takes. */
function expectedMs(question: GuideQuestion): number {
  const usualFollowUps = Math.min(MAX_FOLLOW_UPS[question.probing], 2)
  return minimumMs(question) + usualFollowUps * FOLLOW_UP_MS
}

/** How long a guide should take, for the researcher. */
export function estimateMinutes(guide: Pick<InterviewGuide, 'questions'>): number {
  const total = guide.questions.reduce((sum, question) => sum + expectedMs(question), WRAP_UP_MS)
  return Math.round(total / 60_000)
}

export function remainingMs(guide: Pick<InterviewGuide, 'minutes'>, state: InterviewState): number {
  return guide.minutes * 60_000 - state.activeMs
}

export function minutesLeft(guide: Pick<InterviewGuide, 'minutes'>, state: InterviewState): number {
  return Math.max(1, Math.round(remainingMs(guide, state) / 60_000))
}

/** Above 1 when this person takes longer than expected, below 1 when faster. */
export function paceOf(guide: InterviewGuide, state: InterviewState): number {
  let actual = PACE_PRIOR_MS
  let expected = PACE_PRIOR_MS
  for (const question of guide.questions) {
    const progress = state.progress[question.id]
    if (progress.askedAtMs === null || progress.doneAtMs === null) continue
    if (progress.outcome !== 'answered' && progress.outcome !== 'partly') continue
    actual += progress.doneAtMs - progress.askedAtMs
    expected += minimumMs(question) + progress.followUps * FOLLOW_UP_MS
  }
  return Math.min(3, Math.max(0.5, actual / expected))
}

function requiredStillToAsk(guide: InterviewGuide, state: InterviewState): GuideQuestion[] {
  return guide.questions.filter(
    ({ id, required }) => required && state.progress[id].outcome === null && id !== state.currentId
  )
}

function fits(guide: InterviewGuide, state: InterviewState, expected: number): boolean {
  return remainingMs(guide, state) - WRAP_UP_MS >= expected * paceOf(guide, state)
}

const sum = (questions: GuideQuestion[], cost: (question: GuideQuestion) => number) =>
  questions.reduce((total, question) => total + cost(question), 0)

/** An optional question may not cost the required ones their follow-ups. */
export function hasTimeForOptional(guide: InterviewGuide, state: InterviewState, question: GuideQuestion): boolean {
  return fits(guide, state, expectedMs(question) + sum(requiredStillToAsk(guide, state), expectedMs))
}

export function hasTimeForFollowUp(guide: InterviewGuide, state: InterviewState, question: GuideQuestion): boolean {
  const reserved = sum(requiredStillToAsk(guide, state), question.required ? minimumMs : expectedMs)
  return fits(guide, state, FOLLOW_UP_MS + reserved)
}

/** True when even bare questions and answers no longer fit. */
export function isRunningLate(guide: InterviewGuide, state: InterviewState): boolean {
  return !fits(guide, state, sum(requiredStillToAsk(guide, state), minimumMs))
}

/** From here on, only a finished answer is still taken. */
export function isOverTime(guide: InterviewGuide, state: InterviewState): boolean {
  return remainingMs(guide, state) < -GRACE_MS
}

/** Enough to hear where to find help, think about it, and still have something to go on with. */
export function hasTimeToGoOn(guide: InterviewGuide, state: InterviewState): boolean {
  return remainingMs(guide, state) >= WRAP_UP_MS
}

export function hasTimeToWrapUp(guide: InterviewGuide, state: InterviewState): boolean {
  return remainingMs(guide, state) >= SHORTEST_WRAP_UP_MS
}
