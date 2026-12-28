import { StrictMode, act, useEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it } from 'vitest'
import { selectMetaIsDirty, useStudyMetaStore } from '@/stores/study-meta-store'
import { SettingsTab } from './settings-tab'

const store = () => useStudyMetaStore.getState()
const study = { title: 'Corner shops', status: 'draft', created_at: '2026-12-01T00:00:00Z' }

/** Like the builder: the tab is on the page before the study is in the store, and the study loads once. */
function Builder({ children }: { children: ReactNode }) {
  const loaded = useRef(false)
  useEffect(() => {
    if (loaded.current) return
    loaded.current = true
    store().loadFromStudy({
      ...study,
      id: 'two',
      closing_rule: { type: 'both', closeDate: '2027-01-10T00:00:00.000Z', maxParticipants: 3 },
    })
  }, [])
  return children
}

beforeEach(() => {
  store().loadFromStudy({ ...study, id: 'one', closing_rule: { type: 'none' } })
})

it('keeps the closing rule of a study that loads after the tab is shown', () => {
  const root = createRoot(document.createElement('div'))
  act(() =>
    root.render(
      <StrictMode>
        <Builder>
          <SettingsTab studyId="two" studyType="survey" />
        </Builder>
      </StrictMode>
    )
  )

  expect(store().meta.closingRule).toEqual({ type: 'both', closeDate: '2027-01-10T00:00:00.000Z', maxParticipants: 3 })
  expect(selectMetaIsDirty(store())).toBe(false)
  act(() => root.unmount())
})
