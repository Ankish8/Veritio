import { act, useEffect, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Study } from '@veritio/study-types'
import {
  FloatingActionBarProvider,
  useFloatingActionBar,
} from '@/components/analysis/shared/floating-action-bar/FloatingActionBarContext'
import { useResultsPanels } from './use-results-panels'

const notifications = { hasUnread: false, unreadCount: 0, isConnected: true, connectionError: null, reconnect: vi.fn(), isReconnecting: false }

vi.mock('@/components/collaboration/StudyCommentsPanel', () => ({ StudyCommentsPanel: () => null }))
vi.mock('@/hooks/use-comment-notifications', () => ({ useCommentNotifications: () => notifications }))
vi.mock('@veritio/auth/client', () => ({ useSession: () => ({ data: null }) }))

let bar: ReturnType<typeof useFloatingActionBar>

function Bar() {
  const current = useFloatingActionBar()
  useEffect(() => {
    bar = current
  })
  return null
}

function ResultsPage({ study }: { study: Study }) {
  useResultsPanels(study)
  return null
}

const loadStudy = () => ({ id: 'study-1', study_type: 'ai_interview' }) as Study

describe('the comments of the results page', () => {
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
    notifications.unreadCount = 0
    root = createRoot(document.createElement('div'))
    show(<ResultsPage study={loadStudy()} />)
    act(() => bar.togglePanel('study-comments'))
  })

  afterEach(() => act(() => root.unmount()))

  it('stay open when the results are loaded again', () => {
    show(<ResultsPage study={loadStudy()} />)
    expect(bar.activePanel).toBe('study-comments')
  })

  it('stay open when someone else writes a comment', () => {
    notifications.unreadCount = 1
    show(<ResultsPage study={loadStudy()} />)
    expect(bar.activePanel).toBe('study-comments')
    expect(bar.getCustomPanel('study-comments')?.badge).toBe(1)
  })

  it('go away with the page', () => {
    show(null)
    expect(bar.activePanel).toBeNull()
    expect(bar.pageActions).toEqual([])
  })
})
