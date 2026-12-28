'use client'

import { useEffect } from 'react'
import useSWR from 'swr'
import type { GuideDraft } from '@veritio/interview-engine'
import { getAuthFetchInstance } from '@/lib/swr'
import { selectAiInterviewIsDirty, useAiInterviewBuilderStore } from '@/stores/study-builder'

interface SavedGuide {
  guide: GuideDraft
  hasModel: boolean
  /** The version in this tab when we asked. Null when it had unsaved changes. */
  askedAt: number | null
}

const cleanVersion = () => {
  const state = useAiInterviewBuilderStore.getState()
  return selectAiInterviewIsDirty(state) ? null : state._version
}

async function fetchSavedGuide(url: string): Promise<SavedGuide> {
  const askedAt = cleanVersion()
  const response = await getAuthFetchInstance()(url)
  if (!response.ok) throw new Error('The saved guide could not be loaded')
  const { data } = await response.json()
  return { ...data, askedAt }
}

/**
 * Shows what a teammate, or this person in another tab, saved in the meantime,
 * so that nobody writes over it. Never touches a guide with changes of its own.
 */
export function useSavedGuide(studyId: string, { isPaused }: { isPaused: boolean }): { hasModel: boolean } {
  const { data } = useSWR(`/api/studies/${studyId}/interview-guide`, fetchSavedGuide, {
    revalidateOnFocus: true,
    // The app waits a minute before it asks for the same thing again. Here people switch between two tabs.
    dedupingInterval: 1_000,
    focusThrottleInterval: 1_000,
  })

  useEffect(() => {
    if (!data || isPaused || data.askedAt === null || data.askedAt !== cleanVersion()) return
    const { guide, studyId: loadedId, loadFromApi } = useAiInterviewBuilderStore.getState()
    if (loadedId === studyId && JSON.stringify(guide) !== JSON.stringify(data.guide)) {
      loadFromApi({ guide: data.guide, studyId })
    }
  }, [data, isPaused, studyId])

  return { hasModel: data?.hasModel ?? true }
}
