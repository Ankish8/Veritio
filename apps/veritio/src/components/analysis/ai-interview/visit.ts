import type { Target } from './transcript'

/** Where someone wants to be in the analysis. A new object goes there again. */
export interface Visit {
  questionId?: string
  interviewId?: string
  target?: Target
  /** The button among the answers that led to the interview. */
  from?: string
  /** To step through the interviews with one button. */
  keepFocus?: boolean
}
