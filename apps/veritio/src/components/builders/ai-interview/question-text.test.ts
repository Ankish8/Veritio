import { describe, expect, it } from 'vitest'
import type { DraftQuestion } from '@veritio/interview-engine'
import { completeAddress, isBlank, pastedPoints, questionProblems } from './question-text'

const question = (changes: Partial<DraftQuestion> = {}): DraftQuestion => ({
  id: 'one',
  ask: 'Tell me about the last bill you paid.',
  covers: [],
  required: true,
  probing: 'light',
  show: null,
  ...changes,
})

describe('questionProblems', () => {
  it('has nothing to say about a good question', () => {
    expect(questionProblems(question())).toEqual([])
  })

  it('leaves out what is wrong with the rest of the guide', () => {
    expect(questionProblems(question({ ask: '' })).map(({ code, questionId }) => [code, questionId])).toEqual([
      ['question', 'one'],
    ])
  })
})

describe('isBlank', () => {
  it('is blank only when nothing at all was filled in', () => {
    expect(isBlank(question({ ask: ' ', covers: ['', ' '] }))).toBe(true)
    expect(isBlank(question())).toBe(false)
    expect(isBlank(question({ ask: '', covers: ['how often'] }))).toBe(false)
    expect(isBlank(question({ ask: '', show: { kind: 'link', url: '', label: '' } }))).toBe(false)
  })
})

describe('pastedPoints', () => {
  it('splits a list and drops its bullets and numbers', () => {
    expect(pastedPoints('- how often\n• which app\r\n\n 3. what went wrong\n10) who helped')).toEqual([
      'how often',
      'which app',
      'what went wrong',
      'who helped',
    ])
  })

  it('keeps numbers and dashes that belong to the text', () => {
    expect(pastedPoints('3 to 5 apps\n-5 degrees')).toEqual(['3 to 5 apps', '-5 degrees'])
  })
})

describe('completeAddress', () => {
  it('adds the missing https://', () => {
    expect(completeAddress(' example.com/shop ')).toBe('https://example.com/shop')
    expect(completeAddress('www.example.com')).toBe('https://www.example.com')
  })

  it('leaves everything else alone', () => {
    for (const text of ['https://example.com', 'http://example.com', 'mailto:mia@example.com', 'our shop', '']) {
      expect(completeAddress(text)).toBe(text)
    }
  })
})
