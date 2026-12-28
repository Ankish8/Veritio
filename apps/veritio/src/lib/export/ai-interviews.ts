/** Interviews as rows of a spreadsheet. Used in the browser and by the background export. */

import { CLOSING_ID, type GuideDraft } from '@veritio/interview-engine'
import { answersByQuestion, type InterviewResult } from '../../services/results/ai-interview'
import { clock, transcriptParts } from '../../services/results/ai-interview-transcript'
import { outcomeWording } from '../ai-interview/outcomes'

export const ANSWER_HEADERS = ['Question number', 'Question', 'Outcome', 'Answer', 'Follow-up questions']

/**
 * One row for each question this person was meant to get, also when there is no answer.
 * The number is the place in the guide as it is now, so that it means the same for everyone.
 */
export function answerRows(interview: InterviewResult, guide: Pick<GuideDraft, 'questions'>): Array<Array<string | number>> {
  return answersByQuestion([interview], { questions: [] }).map(({ id, ask, answers: [answer] }) => {
    const here = interview.turns.filter(({ questionId }) => questionId === id)
    const outcome = interview.questions.find((question) => question.id === id)?.outcome ?? null
    const followUps = new Set(here.filter(({ kind }) => kind === 'follow_up').map(({ text }) => text))
    return [
      guide.questions.findIndex((question) => question.id === id) + 1 || '',
      ask,
      id === CLOSING_ID ? 'Answered' : outcomeWording(outcome, here.length > 0).label,
      answer?.text ?? '',
      [...followUps].join('\n'),
    ]
  })
}

export const TRANSCRIPT_HEADERS = ['Time', 'Speaker', 'Question', 'Text']

/** One row each time someone spoke, because a long interview does not fit into one cell. */
export function transcriptRows(interview: InterviewResult): string[][] {
  return transcriptParts(interview).flatMap(({ question, lines }) =>
    lines.map(({ role, text, atMs }) => [clock(atMs), role === 'participant' ? 'Participant' : 'AI interviewer', question?.ask ?? '', text])
  )
}
