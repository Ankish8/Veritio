'use client'

import { useEffect, useState } from 'react'
import { useYjsOptional } from '@/components/yjs'
import { useAiInterviewBuilderStore } from '@/stores/study-builder'
import { syncGuide } from './sync-guide'

interface GuideSyncProps {
  studyId: string
  isReadOnly?: boolean
}

/** Lets everyone who has this builder open work on the same guide. */
export function GuideSync({ studyId, isReadOnly }: GuideSyncProps) {
  const yjs = useYjsOptional()
  const doc = yjs?.doc ?? null
  const awareness = yjs?.awareness ?? null
  const isLoaded = useAiInterviewBuilderStore((state) => state.isHydrated && state.studyId === studyId)

  // Only the first sync counts. After that, changes made without a connection also go into the document.
  const [syncedDoc, setSyncedDoc] = useState<typeof doc>(null)
  if (yjs?.isSynced && doc !== syncedDoc) setSyncedDoc(doc)

  useEffect(() => {
    if (!doc || doc !== syncedDoc || !awareness || !isLoaded) return
    return syncGuide({ doc, awareness, studyId, canEdit: !isReadOnly })
  }, [doc, syncedDoc, awareness, isLoaded, studyId, isReadOnly])

  return null
}
