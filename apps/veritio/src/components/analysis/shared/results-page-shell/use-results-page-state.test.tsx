import { act, useEffect, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FloatingActionBarProvider,
  useFloatingActionBar,
} from '@/components/analysis/shared/floating-action-bar/FloatingActionBarContext'
import { useResultsPageState } from './use-results-page-state'

const router = { replace: vi.fn() }
vi.mock('next/navigation', () => ({ useRouter: () => router }))
vi.mock('@/components/analysis/shared/assistant/assistant-panel', () => ({ AssistantPanel: () => null }))
vi.mock('@/components/analysis/shared/floating-action-bar/panels/StudyInfoPanel', () => ({ StudyInfoPanel: () => null }))
vi.mock('@/hooks/use-assistant-pending-events', () => ({ useAssistantPendingEvents: () => ({ pendingCount: 0 }) }))
vi.mock('@/contexts/segment-context', () => {
  const segments = { applySegment: vi.fn(), activeSegmentId: null, savedSegments: [] }
  return { useSegment: () => segments }
})
vi.mock('@/hooks', () => {
  const saved = { state: { activeSegmentId: null }, setActiveSegmentId: vi.fn(), isHydrated: true }
  return { useAuthFetch: () => fetch, usePersistedResultsState: () => saved }
})

const TABS = ['overview']
let bar: ReturnType<typeof useFloatingActionBar>

function Bar() {
  const current = useFloatingActionBar()
  useEffect(() => {
    bar = current
  })
  return null
}

function ResultsPage({ status }: { status?: 'active' | 'paused' }) {
  useResultsPageState({
    studyId: 'study-1',
    studyType: 'ai_interview',
    studyStatus: status ?? 'active',
    studyDescription: null,
    createdAt: '2026-12-01T10:00:00Z',
    launchedAt: null,
    availableMainTabs: TABS,
  })
  return null
}

describe('the panels of the results page', () => {
  let root: Root

  const show = (page: ReactNode) =>
    act(() =>
      root.render(
        <FloatingActionBarProvider>
          <Bar />
          {page}
        </FloatingActionBarProvider>,
      ),
    )

  beforeEach(() => {
    root = createRoot(document.createElement('div'))
    show(<ResultsPage />)
  })

  afterEach(() => act(() => root.unmount()))

  it('open with a click on their icon', () => {
    act(() => bar.togglePanel('ai-assistant'))
    expect(bar.activePanel).toBe('ai-assistant')
  })

  it('stay open when the study is paused', () => {
    act(() => bar.togglePanel('study-info'))
    show(<ResultsPage status="paused" />)
    expect(bar.activePanel).toBe('study-info')
  })

  it('go away with the page', () => {
    act(() => bar.togglePanel('ai-assistant'))
    show(null)
    expect(bar.activePanel).toBeNull()
    expect(bar.pageActions).toEqual([])
  })
})
