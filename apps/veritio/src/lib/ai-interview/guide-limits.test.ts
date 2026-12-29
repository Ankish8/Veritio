import { describe, expect, it } from 'vitest'
import { emptyGuide, guideDraftSchema, guideProblems, type DraftQuestion, type GuideDraft } from '@veritio/interview-engine'
import { GUIDE_LIMITS } from './guide-limits'

const text = (length: number) => 'a'.repeat(length)
const isAllowed = (changes: Partial<GuideDraft>) => guideDraftSchema.safeParse({ ...emptyGuide(), ...changes }).success

function questions(count: number, changes: Partial<DraftQuestion> = {}): DraftQuestion[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index}`,
    ask: 'How do you pay your bills?',
    covers: [],
    required: true,
    probing: 'light',
    show: null,
    ...changes,
  }))
}

describe('GUIDE_LIMITS', () => {
  it.each<[string, (length: number) => Partial<GuideDraft>, number]>([
    ['goal', (length) => ({ goal: text(length) }), GUIDE_LIMITS.goal.max],
    ['minutes', (minutes) => ({ minutes }), GUIDE_LIMITS.minutes.max],
    ['welcome', (length) => ({ welcome: text(length) }), GUIDE_LIMITS.welcome],
    ['help message', (length) => ({ helpMessage: text(length) }), GUIDE_LIMITS.helpMessage],
    ['questions', (count) => ({ questions: questions(count) }), GUIDE_LIMITS.questions],
    ['wording', (length) => ({ questions: questions(1, { ask: text(length) }) }), GUIDE_LIMITS.ask],
    ['points', (count) => ({ questions: questions(1, { covers: Array(count).fill('Which app') }) }), GUIDE_LIMITS.covers],
    ['point', (length) => ({ questions: questions(1, { covers: [text(length)] }) }), GUIDE_LIMITS.cover],
    [
      'address',
      (length) => ({ questions: questions(1, { show: { kind: 'link', url: text(length), label: '' } }) }),
      GUIDE_LIMITS.showUrl,
    ],
    [
      'caption',
      (length) => ({ questions: questions(1, { show: { kind: 'link', url: '', label: text(length) } }) }),
      GUIDE_LIMITS.showLabel,
    ],
  ])('matches the engine for the %s', (_name, changes, limit) => {
    expect(isAllowed(changes(limit))).toBe(true)
    expect(isAllowed(changes(limit + 1))).toBe(false)
  })

  it('matches the shortest interview and the shortest goal', () => {
    expect(isAllowed({ minutes: GUIDE_LIMITS.minutes.min })).toBe(true)
    expect(isAllowed({ minutes: GUIDE_LIMITS.minutes.min - 1 })).toBe(false)

    const goalProblems = (length: number) =>
      guideProblems({ ...emptyGuide(), goal: text(length) }).filter(({ code }) => code === 'goal')
    expect(goalProblems(GUIDE_LIMITS.goal.min)).toEqual([])
    expect(goalProblems(GUIDE_LIMITS.goal.min - 1)).toHaveLength(1)
  })
})
