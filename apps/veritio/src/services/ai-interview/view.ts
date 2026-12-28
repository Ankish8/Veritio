import type { InterviewGuide, InterviewState, Turn } from '@veritio/interview-engine'
import type { InterviewView } from '../../lib/ai-interview/types'

/** Only what the participant may see. Built field by field, so nothing private slips in later. */
export function viewOf(
  { id, guide, state }: { id: string; guide: InterviewGuide; state: InterviewState },
  turns: readonly Turn[],
  from = 0
): InterviewView {
  const index = guide.questions.findIndex((question) => question.id === state.currentId)
  const current = guide.questions[index]
  const done = guide.questions.filter((question) => state.progress[question.id]?.outcome != null).length

  return {
    interviewId: id,
    revision: state.revision,
    status: state.status,
    endReason: state.endReason,
    language: guide.language,
    minutes: guide.minutes,
    question: current ? { id: current.id, number: index + 1, text: current.ask, show: current.show } : null,
    totalQuestions: guide.questions.length,
    progress: state.status === 'ended' ? 1 : done / guide.questions.length,
    checkingIn: state.checkingIn,
    turns: turns
      .map(({ role, kind, text, questionId }, position) => ({ position, role, kind, text, questionId }))
      .slice(from),
  }
}
