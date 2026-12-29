import { describe, expect, it } from 'vitest'
import { movedPosition } from './use-steady-cursor'

const text = 'Tell me about the last bill.'

/** The cursor is where the "|" is. */
function after(before: string, now: string): string {
  const [left, right] = before.split('|')
  const position = movedPosition(left.length, left + right, now)
  return `${now.slice(0, position)}|${now.slice(position)}`
}

describe('movedPosition', () => {
  it('stays in place when something changes behind it', () => {
    expect(after('Tell| me about the last bill.', `${text} What happened?`)).toBe('Tell| me about the last bill. What happened?')
    expect(after('|Tell me about the last bill.', 'Tell me about it.')).toBe('|Tell me about it.')
  })

  it('moves along when something changes in front of it', () => {
    expect(after('Tell me about the last bill|.', `Think back. ${text}`)).toBe('Think back. Tell me about the last bill|.')
    expect(after('Tell me about the last bill.|', 'About the last bill.')).toBe('About the last bill.|')
  })

  it('ends up behind the new words when the ones around it were replaced', () => {
    expect(after('Tell me about the la|st bill.', 'Tell me about your first bill.')).toBe('Tell me about your fir|st bill.')
    expect(after('one tw|o three', 'one 2 three')).toBe('one 2| three')
  })

  it('never leaves the text', () => {
    expect(after('Tell me about the last bill.|', '')).toBe('|')
    expect(after('aa|a', 'aa')).toBe('aa|')
    expect(after('|', 'New')).toBe('|New')
  })
})
