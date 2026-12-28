import { describe, expect, it } from 'vitest'
import { answerText } from './answer-text'

const choice = { options: [{ id: 'o1', label: 'By app' }, { id: 'o2', label: 'In a shop' }] }

describe('an answer in a spreadsheet', () => {
  it('has the words of a choice, not its id', () => {
    expect(answerText(choice, { optionId: 'o1' })).toBe('By app')
    expect(answerText(choice, { optionIds: ['o2', 'o1'] })).toBe('In a shop; By app')
    expect(answerText(choice, { optionId: 'other', otherText: 'My sister does' })).toBe('Other: My sister does')
    expect(answerText(choice, { optionIds: ['o1', 'other'] })).toBe('By app; Other')
    expect(answerText(choice, { optionId: 'removed-later' })).toBe('removed-later')
  })

  it('has the words of rows, columns, items and scales', () => {
    const matrix = { rows: [{ id: 'r1', label: 'Rent' }, { id: 'r2', label: 'Water' }], columns: [{ id: 'c1', label: 'Easy' }, { id: 'c2', label: 'Late' }] }
    expect(answerText(matrix, { r1: 'c1', r2: ['c1', 'c2'] })).toBe('Rent: Easy; Water: Easy, Late')
    expect(answerText({ items: [{ id: 'i1', label: 'Price' }, { id: 'i2', label: 'Speed' }] }, ['i2', 'i1'])).toBe('Speed; Price')
    expect(answerText({ items: [{ id: 'i1', label: 'Price' }, { id: 'i2', label: 'Speed' }] }, { i1: 70, i2: 30 })).toBe('Price: 70; Speed: 30')
    expect(answerText({ scales: [{ id: 's1', leftLabel: 'Hard', rightLabel: 'Easy' }] }, { s1: -2 })).toBe('Hard / Easy: -2')
  })

  it('keeps numbers and text, and says yes or no', () => {
    expect(answerText(null, { value: 9 })).toBe('9')
    expect(answerText({}, 0)).toBe('0')
    expect(answerText({}, false)).toBe('No')
    expect(answerText({}, 'बहुत आसान था।\nThanks')).toBe('बहुत आसान था।\nThanks')
    expect(answerText({}, undefined)).toBe('')
  })
})
