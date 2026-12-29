import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from '@/test/render-hook'
import { usePublicResultsSettings } from './use-public-results-settings'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/lib/swr', async (original) => ({ ...(await original<object>()), getAuthFetchInstance: () => request }))

describe('sharing results without the right to', () => {
  // The header of the page uses the hook too. It asks for the link first and keeps the refusal to itself.
  it('says so in the Report tab instead of waiting for a link that never comes', async () => {
    request.mockImplementation(async (_url: string, options?: RequestInit) =>
      options?.method ? new Response(null, { status: 403 }) : Response.json({ public_results_token: null, sharing_settings: {} }),
    )
    const header = renderHook(() => usePublicResultsSettings('study-1'))
    const tab = renderHook(() => usePublicResultsSettings('study-1'))
    await vi.waitFor(() => expect(tab.result.current.isLoading).toBe(false))

    await act(() => expect(tab.result.current.updateSettings({ enabled: true })).rejects.toThrow())

    expect(tab.result.current.tokenError).toBe('You do not have permission to share this study')
    header.unmount()
    tab.unmount()
  })
})
