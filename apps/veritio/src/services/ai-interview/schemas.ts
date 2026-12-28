import { z } from 'zod'
import { MAX_ANSWER_CHARS } from '../../lib/ai-interview/types'

/** Pasted text can contain a zero character, and the database can't keep that. */
const answerSchema = z
  .string()
  .transform((text) => text.replaceAll('\u0000', ''))
  .pipe(z.string().trim().min(1).max(MAX_ANSWER_CHARS))

export const interviewStepSchema = z.object({
  /** From the last reply. A step for an older revision is not taken. */
  revision: z.number().int().min(0),
  event: z.discriminatedUnion('type', [
    z.object({ type: z.literal('answer'), text: answerSchema }),
    z.object({ type: z.literal('repeat') }),
    z.object({ type: z.literal('skip') }),
    z.object({ type: z.literal('end') }),
  ]),
  /** How many turns the browser already has. */
  seen: z.number().int().min(0).default(0),
})
