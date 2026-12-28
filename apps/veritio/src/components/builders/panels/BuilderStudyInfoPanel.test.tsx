import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/components/ui/sonner'
import { BuilderStudyInfoPanel } from './BuilderStudyInfoPanel'

/**
 * Regression guard: the panel used to read `meta.participantCount`, a field the
 * builder never populated (the studies table has no participant_count column and
 * the builder's loadMetaFromStudy call omitted it), so a live study with real
 * responses always rendered "Total responses 0".
 */

const storeState = vi.hoisted(() => ({
  meta: {
    status: 'active' as string,
    createdAt: '2026-07-28T10:00:00.000Z',
    updatedAt: '2026-07-29T10:00:00.000Z',
    launchedAt: '2026-07-28T12:00:00.000Z',
    closingRule: { type: 'none' } as Record<string, unknown>,
    language: 'en-US',
    password: null as string | null,
    sessionRecordingSettings: { enabled: false },
  },
  loadFromStudy: vi.fn(),
}))

const realtimeState = vi.hoisted(() => ({
  stats: {
    total: 3,
    completed: 2,
    inProgress: 1,
    abandoned: 0,
    screened: 0,
    completionRate: 67,
    averageDurationSeconds: 245,
    lastResponseAt: '2026-07-29T09:30:00.000Z',
  },
  isLoading: false,
  isConnected: true,
  error: null as string | null,
  refresh: vi.fn(),
}))

const useRealtimeParticipants = vi.hoisted(() => vi.fn())
const authFetch = vi.hoisted(() => vi.fn())

vi.mock('@/stores/study-meta-store', () => ({
  useStudyMetaStore: () => storeState,
}))

vi.mock('@/hooks', () => ({
  useAuthFetch: () => authFetch,
  useRealtimeParticipants: useRealtimeParticipants,
}))

vi.mock('@/components/ui/sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

async function renderPanel() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  await act(async () => {
    createRoot(container).render(
      <BuilderStudyInfoPanel studyType="card_sort" studyId="study-1" />,
    )
  })
  return container
}

describe('BuilderStudyInfoPanel response stats', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useRealtimeParticipants.mockReturnValue(realtimeState)
    storeState.meta.status = 'active'
    storeState.meta.password = null
    storeState.meta.sessionRecordingSettings = { enabled: false }
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('renders the live participant total rather than a store field', async () => {
    const container = await renderPanel()

    expect(useRealtimeParticipants).toHaveBeenCalledWith('study-1', {
      enabled: true,
    })

    const text = container.textContent ?? ''
    expect(text).toContain('Total')
    expect(text).toContain('3')
    expect(text).toContain('Completed')
    expect(text).toContain('Completion rate')
    expect(text).toContain('67%')
  })

  it('formats the average completion time in minutes and seconds', async () => {
    const container = await renderPanel()
    expect(container.textContent).toContain('4m 5s')
  })

  it('states that no auto-close is configured for a live study', async () => {
    const container = await renderPanel()
    expect(container.textContent).toContain('No auto-close set')
  })

  it('counts only completed people towards the goal, like the closing rule does', async () => {
    storeState.meta.closingRule = { type: 'participant_count', maxParticipants: 10 }
    const container = await renderPanel()
    storeState.meta.closingRule = { type: 'none' }

    expect(container.textContent).toContain('2/10')
    const bars = [...container.querySelectorAll('[role="progressbar"]')]
    expect(bars.map((bar) => [bar.getAttribute('aria-label'), bar.getAttribute('aria-valuenow')])).toEqual([['Completion rate', '67'], ['Goal progress', '20']])
  })

  it('shows a placeholder instead of a misleading zero while stats load', async () => {
    useRealtimeParticipants.mockReturnValue({
      ...realtimeState,
      stats: {
        total: 0,
        completed: 0,
        inProgress: 0,
        abandoned: 0,
        screened: 0,
        completionRate: 0,
        averageDurationSeconds: null,
        lastResponseAt: null,
      },
      isLoading: true,
    })

    const container = await renderPanel()
    const text = container.textContent ?? ''
    expect(text).toContain('Total')
    expect(text).not.toContain('Completion rate')
  })

  it('skips the stats fetch for drafts, which cannot have responses', async () => {
    storeState.meta.status = 'draft'
    const container = await renderPanel()

    expect(useRealtimeParticipants).toHaveBeenCalledWith('study-1', {
      enabled: false,
    })
    expect(container.textContent).not.toContain('Total responses')
  })

  it('surfaces password protection and recording only when enabled', async () => {
    storeState.meta.password = 'hunter2'
    storeState.meta.sessionRecordingSettings = { enabled: true }

    const container = await renderPanel()
    const text = container.textContent ?? ''
    expect(text).toContain('Password protected')
    expect(text).toContain('Session recording')
    // The password value itself must never reach the panel
    expect(text).not.toContain('hunter2')
  })
})

describe('BuilderStudyInfoPanel status change', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useRealtimeParticipants.mockReturnValue(realtimeState)
    storeState.meta.status = 'paused'
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  const resume = async () => {
    const container = await renderPanel()
    const button = [...container.querySelectorAll('button')].find(({ textContent }) => textContent?.includes('Resume'))
    await act(async () => button?.click())
  }

  it('says why a study cannot be resumed', async () => {
    const error = 'The interview guide is not finished. Question 4: Write the question.'
    authFetch.mockResolvedValue(Response.json({ error }, { status: 409 }))
    await resume()
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(error)
    expect(storeState.loadFromStudy).not.toHaveBeenCalled()
  })

  it.each([
    ['the answer has no reason', () => Promise.resolve(new Response('Bad gateway', { status: 502 }))],
    ['the connection is lost', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('has words of its own when %s', async (_, answer) => {
    authFetch.mockImplementation(answer)
    await resume()
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Failed to update study status')
  })
})
