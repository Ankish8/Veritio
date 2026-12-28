import { describe, expect, it } from 'vitest'
import { suggestionFailure } from './suggestion-failure'

describe('suggestionFailure', () => {
  it('says what people can do next', () => {
    expect(suggestionFailure({ code: 'too_many', error: 'Too many requests. Please try again later.' })).toContain('limit for this hour')
    expect(suggestionFailure({ code: 'no_model', error: 'The AI could not write a guide.' })).toContain('write your own')
    expect(suggestionFailure(null)).toContain('connection')
  })

  it("passes on why an account can't use interviews", () => {
    expect(suggestionFailure({ code: 'not_available', error: 'AI interviews are not available for this account' })).toBe(
      'AI interviews are not available for this account.'
    )
  })

  it('never shows a technical error', () => {
    expect(suggestionFailure({ error: 'TypeError: x is undefined' })).toBe('Something went wrong on our side. Try again in a moment.')
  })
})
