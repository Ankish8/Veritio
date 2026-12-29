import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@/test/render-hook'
import { useExcludedParticipants } from './use-excluded-participants'

const { toast, request } = vi.hoisted(() => ({ toast: { error: vi.fn() }, request: vi.fn() }))
vi.mock('@/components/ui/sonner', () => ({ toast }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/hooks/use-auth-fetch', () => ({ useAuthFetch: () => request }))

type Hook = ReturnType<typeof useExcludedParticipants>

describe('excluding someone when it does not work', () => {
  beforeEach(() => vi.clearAllMocks())

  async function attempt(change: (hook: Hook) => Promise<void>, answer: () => Promise<Response>) {
    request.mockResolvedValue(Response.json({ excludedIds: ['ada'] }))
    const { result, unmount } = renderHook(() => useExcludedParticipants('study-1', ['ada']))
    request.mockImplementation(answer)
    await act(() => change(result.current))
    const excluded = [...result.current.excludedIds]
    unmount()
    return excluded
  }

  it.each([
    [403, 'Could not exclude. You can only view this study.'],
    [500, 'Could not exclude. Please try again.'],
  ])('takes one person back and says why (%i)', async (status, message) => {
    expect(await attempt((hook) => hook.toggleExclude('ben', true), async () => new Response(null, { status }))).toEqual(['ada'])
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(message)
  })

  it.each([
    [403, 'Could not include. You can only view this study.'],
    [500, 'Could not include. Please try again.'],
  ])('takes several people back and says why (%i)', async (status, message) => {
    expect(await attempt((hook) => hook.bulkToggleExclude(['ada'], false), async () => new Response(null, { status }))).toEqual(['ada'])
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(message)
  })

  it('says so as well when there is no connection', async () => {
    expect(await attempt((hook) => hook.toggleExclude('ben', true), () => Promise.reject(new TypeError('Failed to fetch')))).toEqual(['ada'])
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Could not exclude. Please try again.')
  })
})
