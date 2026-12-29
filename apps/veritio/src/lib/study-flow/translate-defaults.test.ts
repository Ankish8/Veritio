import { describe, expect, it } from 'vitest'
import english from '../../i18n/messages/en-US.json'
import hindi from '../../i18n/messages/hi.json'
import { createStudyFlowSettings, migrateToStudyFlowSettings } from './defaults'
import { translateDefaults } from './translate-defaults'

const interview = () => migrateToStudyFlowSettings(null, null, undefined, 'ai_interview')

describe('the default texts in the language of the study', () => {
  it('translates what nobody changed', () => {
    const flow = translateDefaults(interview(), hindi)
    expect(flow.welcome.title).toBe(hindi.defaults.welcome.title)
    expect(flow.activityInstructions.part1).toBe(hindi.defaults.activityInstructions.part1)
    expect(flow.thankYou).toMatchObject({ ...hindi.defaults.thankYou, enabled: true })
  })

  it('knows the text again after the editor rewrote its tags', () => {
    const flow = interview()
    flow.welcome.message = flow.welcome.message!.replaceAll('<p>', '\n<p class="intro">')
    expect(translateDefaults(flow, hindi).welcome.message).toBe(hindi.defaults.welcome.message)
  })

  it('leaves what people wrote themselves', () => {
    const flow = createStudyFlowSettings({ welcome: { enabled: true, title: 'Namaste', message: '<p>Hello</p>' } })
    expect(translateDefaults(flow, hindi).welcome).toMatchObject({ title: 'Namaste', message: '<p>Hello</p>' })
  })

  it('leaves the instructions of other study types', () => {
    const flow = migrateToStudyFlowSettings(null, null, undefined, 'tree_test')
    expect(translateDefaults(flow, hindi).activityInstructions).toEqual(flow.activityInstructions)
  })

  it('changes nothing in English', () => {
    expect(translateDefaults(interview(), english)).toEqual(interview())
  })
})
