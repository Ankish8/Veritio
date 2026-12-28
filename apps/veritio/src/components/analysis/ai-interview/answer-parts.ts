import type { Turn, TurnKind } from '@veritio/interview-engine'

/** What someone said in one go, and what they were asked right before. */
export interface AnswerPart {
  /** Follow-ups and the like. The question itself is above all the answers. */
  asked: Turn[]
  /** Null when they did not answer the last follow-up. */
  said: Turn | null
}

const EXPLAINS_THE_ANSWER: readonly TurnKind[] = ['follow_up', 'clarification', 'ask_again', 'check_in', 'recap']

export function answerParts(turns: readonly Turn[]): AnswerPart[] {
  const parts: AnswerPart[] = []
  let asked: Turn[] = []
  for (const turn of turns) {
    if (turn.role === 'participant') {
      parts.push({ asked, said: turn })
      asked = []
    } else if (EXPLAINS_THE_ANSWER.includes(turn.kind) && !asked.some(({ text }) => text === turn.text)) {
      asked.push(turn)
    }
  }
  return asked.length > 0 ? [...parts, { asked, said: null }] : parts
}
