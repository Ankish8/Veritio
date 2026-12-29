import { beforeEach, describe, expect, it } from 'vitest'
import { selectMetaIsDirty, useStudyMetaStore } from './study-meta-store'

const store = () => useStudyMetaStore.getState()

beforeEach(() => {
  store().loadFromStudy({ id: 'one', title: 'Corner shops', status: 'active', created_at: '2026-12-01T00:00:00Z' })
})

describe('syncStatus', () => {
  it('takes the status that a closing rule or a teammate set, without anything to save', () => {
    store().syncStatus('one', 'completed')

    expect(store().meta.status).toBe('completed')
    expect(selectMetaIsDirty(store())).toBe(false)
  })

  it('keeps edits that are not saved yet', () => {
    store().setTitle('Corner shops, part two')
    store().syncStatus('one', 'completed')

    expect(store().meta).toMatchObject({ title: 'Corner shops, part two', status: 'completed' })
    expect(selectMetaIsDirty(store())).toBe(true)
  })

  it('leaves another study alone', () => {
    store().syncStatus('two', 'completed')

    expect(store().meta.status).toBe('active')
  })
})
