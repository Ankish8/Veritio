import { beforeEach, describe, expect, it } from 'vitest'
import { useStudyMetaStore } from '@/stores/study-meta-store'
import { changedSettings } from './changed-settings'

const store = () => useStudyMetaStore.getState()
const changes = () => changedSettings(store().meta, store()._snapshot?.meta)

beforeEach(() => {
  store().loadFromStudy({ id: 'one', title: 'Corner shops', status: 'draft', created_at: '2026-12-01T00:00:00Z' })
})

describe('changedSettings', () => {
  it('sends only what someone changed here', () => {
    store().setDescription('How they keep track of debts')
    store().updatePublicResultsSettings({ enabled: true })

    expect(Object.keys(changes())).toEqual(['description', 'sharing_settings'])
    expect(changes().description).toBe('How they keep track of debts')
  })

  it('sends what was taken away', () => {
    store().setPassword('secret')
    store().markSaved()
    store().setPassword(null)

    expect(changes()).toEqual({ password: null })
  })

  it('has nothing to send after a save or a launch', () => {
    store().setTitle('Corner shops, part two')
    store().markSaved()
    store().syncStatus('one', 'active')

    expect(changes()).toEqual({})
  })

  it('sends everything when nobody knows what is saved', () => {
    expect(Object.keys(changedSettings(store().meta, undefined))).toHaveLength(15)
  })
})
