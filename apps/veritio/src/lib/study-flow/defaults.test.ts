import { describe, expect, it } from 'vitest'
import { createStudyFlowSettings, migrateToStudyFlowSettings } from './defaults'

describe('the settings of a study that has none saved', () => {
  it('never end up in the next study', () => {
    const before = structuredClone(createStudyFlowSettings())

    const settings = migrateToStudyFlowSettings('Welcome to the harbour study', 'Bye from the harbour', undefined, 'card_sort')
    expect(settings.welcome.message).toBe('Welcome to the harbour study')
    expect(settings.activityInstructions.part1).not.toBe(before.activityInstructions.part1)

    expect(createStudyFlowSettings()).toEqual(before)
  })

  it('are the defaults', () => {
    expect(createStudyFlowSettings(null)).toEqual(createStudyFlowSettings({}))
  })
})
