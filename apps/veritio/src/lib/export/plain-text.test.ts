import { describe, expect, it } from 'vitest'
import { plainText } from './plain-text'

describe('plainText', () => {
  it.each([
    ['How do you pay?', 'How do you pay?'],
    ['<p>How do\n you <strong>pay</strong>?</p>', 'How do you pay?'],
    ['You said <span data-piping-reference="true" data-question-id="q1">[reason]</span>. Why?', 'You said [reason]. Why?'],
    ['<img src="a.png">', ''],
    ['', ''],
  ])('takes the tags out of %j', (html, text) => {
    expect(plainText(html)).toBe(text)
  })

  it('keeps a "<" that is not a tag', () => {
    expect(plainText('Is 2 < 3 <b>true</b>?')).toBe('Is 2 < 3 true?')
    expect(plainText('I <3 this app')).toBe('I <3 this app')
  })
})
