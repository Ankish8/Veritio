/** What came out of the interviews. Plain functions, because the results page runs them again when someone is excluded. */

import { CLOSING_ID, type EndReason, type GuideDraft, type InterviewGuide, type InterviewState, type Language, type Outcome, type Turn } from '@veritio/interview-engine'
import { OVER_LIMIT } from '../../lib/ai-interview/outcomes'

export interface InterviewQuestionResult {
  id: string
  /** The wording this person was asked. */
  ask: string
  covers: string[]
  /** Positions in `covers` that came up. */
  covered: number[]
  required: boolean
  followUps: number
  /** Null when the interview ended before this question. */
  outcome: Outcome | null
}

export interface InterviewResult {
  id: string
  participantId: string
  status: InterviewState['status']
  endReason: EndReason | null
  language: Language
  /** How long it was meant to take. */
  minutes: number
  /** How long it took, without breaks. */
  activeMs: number
  startedAt: string
  lastActivityAt: string
  endedAt: string | null
  /** Something they said may mean they need help from a person. */
  mayNeedHelp: boolean
  /** From the guide as it was when this interview started. */
  questions: InterviewQuestionResult[]
  /** Everything that was said, in order. */
  turns: Turn[]
}

/** A row of interview_sessions. */
export interface InterviewSessionRow {
  id: string
  participant_id: string
  status: InterviewState['status']
  end_reason: EndReason | null
  guide: InterviewGuide
  state: InterviewState
  active_ms: number
  started_at: string
  last_activity_at: string
  ended_at: string | null
}

export function toInterviewResult(row: InterviewSessionRow, turns: Turn[]): InterviewResult {
  const { guide, state } = row
  return {
    id: row.id,
    participantId: row.participant_id,
    status: row.status,
    endReason: row.end_reason,
    language: guide.language,
    minutes: guide.minutes,
    activeMs: row.active_ms,
    startedAt: row.started_at,
    lastActivityAt: row.last_activity_at,
    endedAt: row.ended_at,
    mayNeedHelp: row.end_reason === 'distress' || turns.some(({ kind }) => kind === 'check_in' || kind === 'help'),
    questions: guide.questions.map(({ id, ask, covers, required }) => {
      const { outcome, covered, followUps } = state.progress[id]
      return { id, ask, covers, covered, required, followUps, outcome }
    }),
    turns,
  }
}

/** Questions that got an answer, also when something was missing or the AI interviewer could not check it. */
export function answeredCount({ questions }: Pick<InterviewResult, 'questions'>): number {
  return questions.filter(({ outcome }) => outcome === 'answered' || outcome === 'partly' || outcome === 'unread').length
}

/** What a segment can filter by, next to what is known about the participant. */
export function segmentResponses(interviews: readonly InterviewResult[]) {
  return interviews.map((interview) => ({
    participant_id: interview.participantId,
    total_time_ms: interview.activeMs,
    questionsAnsweredCount: answeredCount(interview),
    totalQuestions: interview.questions.length,
  }))
}

export interface QuestionAnswer {
  interviewId: string
  participantId: string
  outcome: Outcome | null
  /** Everything they said to this question, follow-ups included. */
  text: string
  /** The question, the follow-ups and the answers, in order. */
  turns: Turn[]
}

export interface QuestionResult {
  id: string
  ask: string
  /** False for a question that was taken out of the guide after some people had answered it. */
  inGuide: boolean
  /** True when not everyone was asked in the same words. */
  reworded: boolean
  /** Only people who said something. */
  answers: QuestionAnswer[]
  /** They skipped it. Someone who said so in words is among the answers. */
  skipped: number
  /** Not asked, because time was short or they had already told us, or they left before answering. */
  noAnswer: number
}

/** The answers of everyone, question by question, in the order of the guide. The closing question comes last. */
export function answersByQuestion(interviews: readonly InterviewResult[], guide: Pick<GuideDraft, 'questions'>): QuestionResult[] {
  const results = new Map<string, QuestionResult>()
  for (const { id, ask } of guide.questions) results.set(id, newQuestion(id, ask, true))
  for (const interview of interviews) {
    for (const { id, ask, outcome } of interview.questions) {
      const result = results.get(id) ?? newQuestion(id, ask, false)
      results.set(id, result)
      if (result.ask !== ask) result.reworded = true
      const answer = answerTo(interview, id, outcome)
      if (answer) result.answers.push(answer)
      else if (outcome === 'declined') result.skipped++
      else result.noAnswer++
    }
  }

  const closing = newQuestion(CLOSING_ID, 'Anything to change or add', true)
  for (const interview of interviews) {
    const answer = answerTo(interview, CLOSING_ID, null)
    if (answer) closing.answers.push(answer)
    else if (interview.turns.some(({ questionId }) => questionId === CLOSING_ID)) closing.skipped++
    else closing.noAnswer++
  }
  return closing.answers.length > 0 ? [...results.values(), closing] : [...results.values()]
}

function newQuestion(id: string, ask: string, inGuide: boolean): QuestionResult {
  return { id, ask, inGuide, reworded: false, answers: [], skipped: 0, noAnswer: 0 }
}

function answerTo(interview: InterviewResult, questionId: string, outcome: Outcome | null): QuestionAnswer | null {
  const turns = interview.turns.filter((turn) => turn.questionId === questionId)
  const said = turns.filter(({ role }) => role === 'participant')
  if (said.length === 0) return null
  return { interviewId: interview.id, participantId: interview.participantId, outcome, text: said.map(({ text }) => text).join('\n\n'), turns }
}

/**
 * Someone can start below the plan's response limit and finish after it was reached.
 * They are never completed then, but they did not leave early either.
 */
export function withOverLimit<P extends { id: string; status: string | null }>(participants: readonly P[], interviews: readonly InterviewResult[]): P[] {
  const finished = new Map(
    interviews
      .filter(({ status, turns }) => status === 'ended' && turns.some(({ role }) => role === 'participant'))
      .map(({ participantId, endedAt }) => [participantId, endedAt])
  )
  return participants.map((participant) =>
    participant.status !== 'completed' && finished.has(participant.id)
      ? { ...participant, status: OVER_LIMIT, completed_at: finished.get(participant.id) }
      : participant
  )
}

/** Leaves out the people the team excluded, and counts again. */
export function withoutExcluded<P extends { id: string; status: string | null }, R extends { participant_id: string }>(
  { interviews, participants, flowResponses }: { interviews: readonly InterviewResult[]; participants: readonly P[]; flowResponses: readonly R[] },
  excludedIds: ReadonlySet<string>
) {
  const kept = {
    interviews: interviews.filter(({ participantId }) => !excludedIds.has(participantId)),
    participants: participants.filter(({ id }) => !excludedIds.has(id)),
    flowResponses: flowResponses.filter(({ participant_id }) => !excludedIds.has(participant_id)),
  }
  return { ...kept, metrics: interviewMetrics(kept.interviews, kept.participants) }
}

export interface InterviewMetrics {
  /** Without the ones over the limit. */
  totalParticipants: number
  completedParticipants: number
  abandonedParticipants: number
  /** They finished after the plan's response limit was reached. */
  overLimitParticipants: number
  /** From 0 to 100. */
  completionRate: number
  /** Of the interviews that count. */
  averageDurationMs: number
  /** Questions that got an answer, per interview that counts. */
  averageAnswers: number
  /** Among everyone, also people who left. */
  mayNeedHelp: number
}

/** Only completed participants count, as in every other study. Pass them through `withOverLimit` first. */
export function interviewMetrics(
  interviews: readonly InterviewResult[],
  participants: ReadonlyArray<{ id: string; status: string | null }>
): InterviewMetrics {
  const completed = new Set(participants.filter(({ status }) => status === 'completed').map(({ id }) => id))
  const overLimit = participants.filter(({ status }) => status === OVER_LIMIT).length
  const total = participants.length - overLimit
  const counted = interviews.filter(({ participantId }) => completed.has(participantId))
  const average = (of: (interview: InterviewResult) => number) =>
    counted.length === 0 ? 0 : counted.reduce((sum, interview) => sum + of(interview), 0) / counted.length

  return {
    totalParticipants: total,
    completedParticipants: completed.size,
    abandonedParticipants: participants.filter(({ status }) => status === 'abandoned').length,
    overLimitParticipants: overLimit,
    completionRate: total === 0 ? 0 : (completed.size / total) * 100,
    averageDurationMs: average(({ activeMs }) => activeMs),
    averageAnswers: average(answeredCount),
    mayNeedHelp: interviews.filter(({ mayNeedHelp }) => mayNeedHelp).length,
  }
}
