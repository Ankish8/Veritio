import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRealtimeResultsRefresh } from './use-realtime-results-refresh'

const router = { replace: vi.fn() }
vi.mock('next/navigation', () => ({ useRouter: () => router }))
const cache = { mutate: vi.fn() }
vi.mock('swr', async (original) => ({ ...(await original<object>()), useSWRConfig: () => cache }))

const site = vi.fn(async () => new Response(null, { status: 200 }))

function ResultsPage() {
  useRealtimeResultsRefresh('study-1', true, 60_000)
  return null
}

describe('loading new results by itself', () => {
  let root: Root
  let isHidden = false

  const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', site)
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => (isHidden ? 'hidden' : 'visible'))
    isHidden = false
    router.replace.mockClear()
    cache.mutate.mockClear()
    root = createRoot(document.createElement('div'))
    act(() => root.render(<ResultsPage />))
  })

  afterEach(() => {
    act(() => root.unmount())
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('happens once a minute and leaves the page where it is', async () => {
    await wait(59)
    expect(router.replace).not.toHaveBeenCalled()
    await wait(1)
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(window.location.href, { scroll: false })
    await wait(60)
    expect(router.replace).toHaveBeenCalledTimes(2)
  })

  it('also asks again who is excluded, because a teammate may have changed it', async () => {
    await wait(59)
    expect(cache.mutate).not.toHaveBeenCalled()
    await wait(1)
    expect(cache.mutate).toHaveBeenCalledExactlyOnceWith('/api/studies/study-1/excluded-participants')
  })

  it.each(['pointerdown', 'keydown'])('waits until nobody has used the page for ten seconds (%s)', async (use) => {
    await wait(55)
    window.dispatchEvent(new Event(use))
    await wait(9)
    expect(router.replace).not.toHaveBeenCalled()
    await wait(1)
    expect(router.replace).toHaveBeenCalledOnce()
  })

  it('waits while the tab is hidden and catches up when someone comes back', async () => {
    isHidden = true
    await wait(300)
    expect(router.replace).not.toHaveBeenCalled()
    isHidden = false
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    expect(router.replace).toHaveBeenCalledOnce()
  })

  it.each([
    ['there is no connection', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server restarts', () => Promise.resolve(new Response(null, { status: 502 }))],
  ])('keeps the page while %s', async (_, answer) => {
    site.mockImplementationOnce(answer)
    await wait(60)
    expect(router.replace).not.toHaveBeenCalled()
    await wait(60)
    expect(router.replace).toHaveBeenCalledOnce()
  })

  it('leaves it when someone clicks during the check', async () => {
    let answer = (_: Response) => {}
    site.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    await wait(60)
    window.dispatchEvent(new Event('pointerdown'))
    await act(async () => answer(new Response(null, { status: 200 })))
    expect(router.replace).not.toHaveBeenCalled()
  })
})
