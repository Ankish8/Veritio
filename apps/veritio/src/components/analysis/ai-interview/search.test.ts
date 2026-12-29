import { describe, expect, it } from 'vitest'
import { excerpt, findHits, fold, splitByHits } from './search'

const marked = (text: string, query: string) => splitByHits(text, query).map((piece) => (piece.hit ? `[${piece.text}]` : piece.text)).join('')

describe('finding words in answers', () => {
  it('ignores capitals, accents and the kind of quote', () => {
    expect(marked('I don’t pay in a Café', "don't")).toBe('I [don’t] pay in a Café')
    expect(marked('I don’t pay in a Café', 'CAFE')).toBe('I don’t pay in a [Café]')
    expect(marked('Cafe\u0301 first', 'cafe')).toBe('[Cafe\u0301] first')
  })

  it('finds every place, and phrases across a line break', () => {
    expect(marked('late, then late again', 'late')).toBe('[late], then [late] again')
    expect(marked('It was\nlate', 'was  late ')).toBe('It [was\nlate]')
  })

  it('keeps Hindi letters whole', () => {
    expect(marked('मैं बिलों से डरती हूँ', 'बिल')).toBe('मैं [बिलों] से डरती हूँ')
    // One letter, typed in two ways.
    expect(findHits('ज\u093cरूर', '\u095bरूर')).toHaveLength(1)
  })

  it('finds nothing for an empty search', () => {
    expect(findHits('anything', '  ')).toEqual([])
    expect(splitByHits('anything', '')).toEqual([{ text: 'anything', hit: false }])
  })

  it('never loses text', () => {
    const text = 'Zahlt 😀 am 1. März, \n\nक्या “heute” ist'
    for (const query of ['a', '😀', 'märz', 'क', '"heute"', ' ']) {
      expect(splitByHits(text, query).map((piece) => piece.text).join('')).toBe(text)
    }
  })

  it('folds the same way as a whole and letter by letter', () => {
    const text = 'Ünïté “Straße” ज़रूर İstanbul'
    expect([...text].map(fold).join('')).toBe(fold(text))
  })
})

describe('excerpts', () => {
  const sentence = 'We pay the rent on the first of the month. '
  const long = sentence.repeat(40) + 'Then the gas was cut off. ' + sentence.repeat(20)

  it('shows short texts in full', () => {
    expect(excerpt(sentence)).toEqual({ text: sentence, cutBefore: false, cutAfter: false })
    expect(excerpt(sentence.repeat(12)).cutAfter).toBe(false)
  })

  it('shows the start of a long text and ends at a word', () => {
    const { text, cutBefore, cutAfter } = excerpt(long)
    expect(cutBefore).toBe(false)
    expect(cutAfter).toBe(true)
    expect(text.length).toBeLessThanOrEqual(420)
    expect(long[text.length]).toBe(' ')
  })

  it('moves to the first hit when that comes later', () => {
    const { text, cutBefore, cutAfter } = excerpt(long, 'gas was cut')
    expect(text).toContain('Then the gas was cut off.')
    expect([cutBefore, cutAfter]).toEqual([true, true])
  })

  it('stays at the start when the hit is already there', () => {
    expect(excerpt(long, 'rent')).toEqual(excerpt(long))
  })

  it('cuts a text without spaces between letters', () => {
    const { text } = excerpt('😀'.repeat(400))
    expect(text).toBe('😀'.repeat(210))
    expect(excerpt('हिं'.repeat(300)).text.endsWith('हिं')).toBe(true)
  })
})
