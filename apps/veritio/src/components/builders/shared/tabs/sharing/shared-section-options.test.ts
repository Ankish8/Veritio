import { describe, expect, it } from 'vitest'
import { getSharedSectionOptions } from './shared-section-options'

const keysFor = (studyType?: string) => getSharedSectionOptions(studyType).map((option) => option.key)

describe('getSharedSectionOptions', () => {
  it('offers recordings only for website tests', () => {
    expect(keysFor('live_website_test')).toContain('recordings')
    for (const studyType of ['card_sort', 'survey', 'first_click', undefined]) {
      expect(keysFor(studyType)).toEqual(['overview', 'participants', 'analysis', 'questionnaire', 'aiInsights'])
    }
  })

  it('says that Participants includes names and emails', () => {
    for (const studyType of ['live_website_test', 'survey']) {
      const participants = getSharedSectionOptions(studyType).find((option) => option.key === 'participants')
      expect(participants?.description).toContain('names and emails')
    }
  })
})
