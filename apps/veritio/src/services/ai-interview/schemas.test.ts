import { describe, expect, it } from 'vitest'
import { interviewStepSchema } from './schemas'

const answer = (text: string) => interviewStepSchema.safeParse({ revision: 0, event: { type: 'answer', text } })

describe('an answer', () => {
  it('loses only what the database can’t keep', () => {
    expect(answer('  With my \u0000phone\u200D \u{1F44D} \uD83D').data?.event).toEqual({ type: 'answer', text: 'With my phone\u200D \u{1F44D}' })
  })

  it('needs some text, and not too much', () => {
    expect(answer(' \u0000 ').success).toBe(false)
    expect(answer('a'.repeat(5_000)).success).toBe(true)
    expect(answer('a'.repeat(5_001)).success).toBe(false)
  })
})
