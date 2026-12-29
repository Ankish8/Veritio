'use client'

import { useCallback } from 'react'
import useSWR from 'swr'
import { getAuthFetchInstance } from '@/lib/swr'
import type { FeatureFlag, FlagScope } from './flag-access'

/** What isn't sent stays as it is. */
export interface FlagChange {
  id?: string
  key: string
  name: string
  description?: string | null
  enabled: boolean
  scope?: FlagScope
  scopeIds?: string[]
}

interface FeatureFlagsResponse {
  flags: FeatureFlag[]
  workspaceNames: Record<string, string>
}

export function useFeatureFlags() {
  const { data, error, isLoading, mutate } = useSWR<FeatureFlagsResponse>('/api/admin/feature-flags', { refreshInterval: 60000 })

  const send = useCallback(
    async (url: string, init: RequestInit) => {
      const response = await getAuthFetchInstance()(url, init)
      if (!response.ok) throw new Error('This change could not be saved. Please try again.')
      await mutate()
    },
    [mutate]
  )

  const saveFlag = useCallback(
    (change: FlagChange) =>
      send('/api/admin/feature-flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
      }),
    [send]
  )
  const deleteFlag = useCallback((id: string) => send(`/api/admin/feature-flags/${id}`, { method: 'DELETE' }), [send])

  return { flags: data?.flags ?? [], workspaceNames: data?.workspaceNames ?? {}, error, isLoading, retry: mutate, saveFlag, deleteFlag }
}
