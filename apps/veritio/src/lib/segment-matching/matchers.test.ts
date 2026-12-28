import { describe, expect, it } from 'vitest'
import type { Participant, SegmentCondition, StudyFlowQuestionRow, StudyFlowResponseRow } from '@veritio/study-types'
import { matchesCondition } from './matchers'

const participant = { id: 'p1', status: 'completed' } as Participant
const options = [{ id: 'id-app', label: 'By app' }, { id: 'id-shop', label: 'In a shop' }]

/** The answers have the shapes the player saves, the conditions the ones the dialog makes. */
function matches(type: string, answer: unknown, operator: SegmentCondition['operator'], value: SegmentCondition['value']): boolean {
  const question = { id: 'q1', question_type: type, config: type.endsWith('choice') ? { options } : {} } as unknown as StudyFlowQuestionRow
  const response = { participant_id: 'p1', question_id: 'q1', response_value: answer } as StudyFlowResponseRow
  return matchesCondition(participant, { id: 'c1', type: 'question_response', questionId: 'q1', operator, value }, [response], [question])
}

describe('a condition on an answer', () => {
  it.each(['multiple_choice', 'image_choice'])('finds the label of what someone chose (%s)', (type) => {
    expect(matches(type, { optionId: 'id-app' }, 'equals', 'By app')).toBe(true)
    expect(matches(type, { optionId: 'id-app' }, 'equals', 'In a shop')).toBe(false)
    expect(matches(type, { optionIds: ['id-shop', 'id-app'] }, 'contains', 'By app')).toBe(true)
    expect(matches(type, { optionId: 'id-app' }, 'not_equals', 'By app')).toBe(false)
    expect(matches(type, { optionId: 'id-app' }, 'not_equals', 'In a shop')).toBe(true)
  })

  it('still finds a choice by its id', () => {
    expect(matches('multiple_choice', { optionId: 'id-app' }, 'equals', 'id-app')).toBe(true)
  })

  it('finds a yes or no', () => {
    expect(matches('yes_no', true, 'equals', 'Yes')).toBe(true)
    expect(matches('yes_no', false, 'equals', 'Yes')).toBe(false)
    expect(matches('yes_no', false, 'not_equals', 'Yes')).toBe(true)
  })

  it('finds a number that was typed', () => {
    expect(matches('nps', { value: 9 }, 'equals', '9')).toBe(true)
    expect(matches('nps', { value: 9 }, 'not_equals', '9')).toBe(false)
    expect(matches('opinion_scale', 4, 'equals', '4')).toBe(true)
    expect(matches('slider', 40, 'equals', '4')).toBe(false)
  })

  it('leaves out someone who did not answer', () => {
    expect(matchesCondition(participant, { id: 'c1', type: 'question_response', questionId: 'q1', operator: 'not_equals', value: 'Yes' }, [], [])).toBe(false)
  })
})
