import { describe, expect, it } from 'vitest'
import { emptyGuide, type DraftQuestion, type GuideDraft } from '@veritio/interview-engine'
import { validateInterviewGuide } from './ai-interview-validator'

const question = (id: string, changes: Partial<DraftQuestion> = {}): DraftQuestion => ({
  id,
  ask: 'Tell me about the last bill you paid.',
  covers: [],
  required: true,
  probing: 'light',
  show: null,
  ...changes,
})

const guide = (changes: Partial<GuideDraft>): GuideDraft => ({
  ...emptyGuide(),
  goal: 'Find out how people pay their bills.',
  ...changes,
})

describe('validateInterviewGuide', () => {
  it('asks for a goal and a question when nothing is written yet', () => {
    const issues = validateInterviewGuide()
    expect(issues.map(({ message, navigationPath }) => [message, navigationPath.itemId])).toEqual([
      ['Say what you want to learn.', 'goal'],
      ['Add at least one question.', 'no_questions'],
    ])
  })

  it('names the question and leads to it', () => {
    const issues = validateInterviewGuide(
      guide({
        questions: [
          question('first'),
          question('second', { ask: ' ' }),
          question('third', { show: { kind: 'link', url: 'example.com', label: 'Our shop' } }),
        ],
      })
    )
    expect(issues.map(({ message, navigationPath }) => [message.split(': ')[0], navigationPath])).toEqual([
      ['Question 2', { tab: 'interview-guide', itemId: 'second' }],
      ['Question 3', { tab: 'interview-guide', itemId: 'third' }],
    ])
  })

  it('lets a guide start that only has advice left', () => {
    const issues = validateInterviewGuide(
      guide({ minutes: 10, questions: Array.from({ length: 12 }, (_, index) => question(`q${index}`, { probing: 'deep' })) })
    )
    expect(issues).toEqual([])
  })
})
