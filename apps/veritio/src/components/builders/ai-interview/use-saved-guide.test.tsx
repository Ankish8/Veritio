import { act } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyGuide, type GuideDraft } from '@veritio/interview-engine'
import { swrConfig } from '@veritio/swr-config'

const server = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock('@/lib/swr', () => ({ getAuthFetchInstance: () => server.fetch }))

import { useAiInterviewBuilderStore } from '@/stores/study-builder'
import { renderHook } from '@/test/render-hook'
import { useSavedGuide } from './use-saved-guide'

const guide = (goal: string): GuideDraft => ({ ...emptyGuide(), goal })
const store = () => useAiInterviewBuilderStore.getState()

/** The server answers only when the test says so. */
function answerLater() {
  let answer!: (data: { guide: GuideDraft; hasModel: boolean }) => void
  server.fetch.mockReturnValue(
    new Promise((resolve) => {
      answer = (data) => resolve({ ok: true, json: async () => ({ data }) })
    })
  )
  return (data: { guide: GuideDraft; hasModel?: boolean }) => act(async () => answer({ hasModel: true, ...data }))
}

describe('useSavedGuide', () => {
  let unmount = () => {}

  const open = (isPaused = false) => {
    const hook = renderHook(
      () => useSavedGuide('study', { isPaused }),
      (children) => <SWRConfig value={{ ...swrConfig, provider: () => new Map() }}>{children}</SWRConfig>
    )
    unmount = hook.unmount
    return hook.result
  }

  beforeEach(() => {
    store().reset()
    store().setHydrated(true)
    store().loadFromApi({ studyId: 'study', guide: guide('Mine') })
  })

  afterEach(() => {
    unmount()
    vi.useRealTimers()
  })

  it('takes over what was saved somewhere else', async () => {
    const answer = answerLater()
    open()
    await answer({ guide: guide('Theirs') })
    expect(store().guide.goal).toBe('Theirs')
    expect(store()._version).toBe(store()._savedVersion)
  })

  it('looks again when people come back to this tab', async () => {
    vi.useFakeTimers({ now: Date.now() })
    const first = answerLater()
    open()
    await first({ guide: guide('Mine') })
    await act(() => vi.advanceTimersByTimeAsync(3_000))
    const second = answerLater()
    act(() => void window.dispatchEvent(new Event('focus')))
    await second({ guide: guide('Theirs') })
    await act(() => vi.advanceTimersByTimeAsync(100))
    expect(store().guide.goal).toBe('Theirs')
  })

  it('never writes over changes that are not saved yet', async () => {
    store().updateGuide({ goal: 'Mine, changed' })
    const answer = answerLater()
    open()
    await answer({ guide: guide('Theirs') })
    expect(store().guide.goal).toBe('Mine, changed')
  })

  it('ignores an answer that is older than what was typed meanwhile', async () => {
    const answer = answerLater()
    open()
    act(() => store().updateGuide({ goal: 'Typed while waiting' }))
    act(() => store().markSaved())
    await answer({ guide: guide('Mine') })
    expect(store().guide.goal).toBe('Typed while waiting')
  })

  it('leaves the guide alone while it is edited together', async () => {
    const answer = answerLater()
    open(true)
    await answer({ guide: guide('Theirs') })
    expect(store().guide.goal).toBe('Mine')
  })

  it('knows if there is an AI model, and expects one until it hears otherwise', async () => {
    const answer = answerLater()
    const result = open()
    expect(result.current.hasModel).toBe(true)
    await answer({ guide: guide('Mine'), hasModel: false })
    expect(result.current.hasModel).toBe(false)
  })
})
