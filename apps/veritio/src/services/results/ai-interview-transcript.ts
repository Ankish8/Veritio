/** An interview the way someone reads it: cut into its questions, without the short words in between. */

import type { Turn } from '@veritio/interview-engine'
import type { InterviewQuestionResult, InterviewResult } from './ai-interview'

export interface TranscriptLine extends Turn {
  /** Its place among everything that was said. */
  position: number
}

export interface TranscriptPart {
  /** Null for the welcome and the goodbye. */
  questionId: string | null
  /** Null as well for the closing question, which is not in the guide. */
  question: InterviewQuestionResult | null
  lines: TranscriptLine[]
}

/** In the order in which it was said. An optional question may have been passed over and asked later. */
export function transcriptParts({ turns, questions }: Pick<InterviewResult, 'turns' | 'questions'>): TranscriptPart[] {
  const parts: TranscriptPart[] = []
  for (const line of withBridges(turns)) {
    let part = parts.at(-1)
    if (!part || part.questionId !== line.questionId) {
      part = { questionId: line.questionId, question: questions.find(({ id }) => id === line.questionId) ?? null, lines: [] }
      parts.push(part)
    }
    part.lines.push(line)
  }
  return parts
}

/** "Okay." belongs to the previous question, but is said together with the next one. */
function withBridges(turns: readonly Turn[]): TranscriptLine[] {
  const lines: TranscriptLine[] = []
  let bridges: TranscriptLine[] = []
  turns.forEach((turn, position) => {
    if (turn.kind === 'bridge') {
      bridges.push({ ...turn, position })
    } else if (turn.role === 'interviewer') {
      lines.push({ ...turn, position, text: [...bridges, turn].map(({ text }) => text).join(' ') })
      bridges = []
    } else {
      lines.push(...bridges, { ...turn, position })
      bridges = []
    }
  })
  return [...lines, ...bridges]
}

/** Questions that never came up, because time was short, it was covered, or the interview stopped before them. */
export function questionsNotAsked({ turns, questions }: Pick<InterviewResult, 'turns' | 'questions'>): InterviewQuestionResult[] {
  const asked = new Set(turns.map(({ questionId }) => questionId))
  return questions.filter(({ id }) => !asked.has(id))
}

/** 754000 is 12:34. */
export function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Plain text, to paste somewhere else. */
export function transcriptText(interview: Pick<InterviewResult, 'turns' | 'questions'>, name: string): string {
  return transcriptParts(interview)
    .flatMap(({ lines }) => lines)
    .map(({ role, text, atMs }) => `${role === 'participant' ? name : 'AI interviewer'} (${clock(atMs)})\n${text}`)
    .join('\n\n')
}
