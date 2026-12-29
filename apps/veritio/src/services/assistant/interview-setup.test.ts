import { describe, expect, it } from 'vitest'
import { emptyGuide, guideDraftSchema } from '@veritio/interview-engine'
import { guideFindings, INTERVIEW_REFUSALS, refusedSettings, unfinishedGuide } from './interview-setup'

describe('what is still missing in a guide', () => {
  it('names the guide or the question', () => {
    expect(guideFindings(emptyGuide())).toEqual([
      { level: 'error', item: 'Interview guide', detail: 'Say what you want to learn' },
      { level: 'error', item: 'Interview guide', detail: 'Add at least one question' },
    ])

    const guide = guideDraftSchema.parse({ goal: 'Find out how people pay their bills.', questions: [{ id: 'a', ask: 'How do you pay your bills?' }, { id: 'b', ask: ' ' }] })
    expect(guideFindings(guide)).toEqual([{ level: 'error', item: 'Question 2', detail: 'Write the question' }])
  })
})

describe('why a guide cannot be launched', () => {
  const question = (id: string, ask: string) => ({ id, ask })
  const goal = 'Find out how people pay their bills.'

  it('says what to do first', () => {
    expect(unfinishedGuide(emptyGuide())).toBe('The interview guide is not finished. Say what you want to learn. Add at least one question.')
    expect(unfinishedGuide(guideDraftSchema.parse({ goal, questions: [question('a', '')] }))).toBe('The interview guide is not finished. Question 1: Write the question.')
  })

  it('lets a finished guide through, also when there is advice', () => {
    const guide = guideDraftSchema.parse({ goal, minutes: 10, questions: Array.from({ length: 12 }, (_, index) => question(`q${index}`, 'How do you pay your bills?')) })
    expect(guideFindings(guide).map(({ level }) => level)).toEqual(['warning'])
    expect(unfinishedGuide(guide)).toBeNull()
  })
})

describe('settings of an AI interview', () => {
  it('accepts the study flow and nothing else', () => {
    expect(refusedSettings({ studyFlow: { welcome: { enabled: true } } })).toBeNull()
    expect(refusedSettings({ goal: 'secret' })).toBe(INTERVIEW_REFUSALS.settings)
    expect(refusedSettings({ studyFlow: {}, minutes: 20 })).toBe(INTERVIEW_REFUSALS.settings)
  })

  it('keeps the step in which people agree', () => {
    expect(refusedSettings({ studyFlow: { activityInstructions: { enabled: false } } })).toBe(INTERVIEW_REFUSALS.instructions)
    expect(refusedSettings({ studyFlow: { activityInstructions: { part1: 'Hello' } } })).toBeNull()
  })
})
