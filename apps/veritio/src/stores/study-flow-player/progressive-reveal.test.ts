import { describe, expect, it } from 'vitest'
import type { StudyFlowQuestion } from '@veritio/study-types/study-flow-types'
import { initializeProgressiveReveal, type ProgressiveRevealState } from './progressive-reveal'

const NOTHING: ProgressiveRevealState = { revealedQuestionIds: new Set(), activeQuestionId: null }
const shown = (...ids: string[]): ProgressiveRevealState => ({ revealedQuestionIds: new Set(ids), activeQuestionId: ids[ids.length - 1] })

const reveal = (state: ProgressiveRevealState, visible: string[], answered: string[]) => {
  const next = initializeProgressiveReveal(state, visible.map((id) => ({ id }) as StudyFlowQuestion), new Map(answered.map((id) => [id, {}])))
  return [[...next.revealedQuestionIds].join(' '), next.activeQuestionId]
}

describe('a survey that shows one question after the other', () => {
  it('starts with the first question', () => {
    expect(reveal(NOTHING, ['a', 'b', 'c'], [])).toEqual(['a', 'a'])
    expect(reveal(NOTHING, [], [])).toEqual(['', null])
  })

  it('goes on after the last answer when people come back', () => {
    expect(reveal(NOTHING, ['a', 'b', 'c', 'd'], ['a', 'b'])).toEqual(['a b c', 'c'])
    expect(reveal(NOTHING, ['a', 'b', 'c', 'd'], ['a', 'c'])).toEqual(['a b c d', 'd'])
    expect(reveal(NOTHING, ['a', 'b'], ['a', 'b'])).toEqual(['a b', 'b'])
  })

  it('stays where people are when an answer adds or removes a question', () => {
    expect(reveal(shown('a', 'b', 'c'), ['a', 'b', 'c', 'extra', 'd'], ['a', 'b', 'c'])).toEqual(['a b c', 'c'])
    expect(reveal(shown('a', 'b', 'c'), ['a', 'extra', 'b', 'c', 'd'], ['a', 'b'])).toEqual(['a extra b c', 'c'])
    expect(reveal(shown('a', 'b', 'c'), ['a', 'c', 'd'], ['a'])).toEqual(['a c', 'c'])
    expect(reveal(shown('a', 'b'), ['a', 'd'], ['a'])).toEqual(['a', 'a'])
  })
})
