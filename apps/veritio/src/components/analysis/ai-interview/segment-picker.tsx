'use client'

import { useState } from 'react'
import type { SegmentConditionsV2 } from '@veritio/study-types'
import { CreateSegmentModal } from '@/components/analysis/card-sort/participants'
import { CardSortSegmentDropdown } from '@/components/analysis/card-sort/segment-dropdown'
import { useSegment } from '@/contexts/segment-context'
import { useAuthFetch } from '@/hooks'

interface SegmentPickerProps {
  studyId: string
  onViewAllSegments: () => void
}

/** The segments of this study, the same as on the other tabs. */
export function SegmentPicker({ studyId, onViewAllSegments }: SegmentPickerProps) {
  const [isCreating, setIsCreating] = useState(false)
  const authFetch = useAuthFetch()
  const { savedSegments, setSavedSegments, activeSegmentId, applySegment, clearSegment, availableQuestions, availableUrlTags, categoriesRange, timeRange } = useSegment()

  async function save(name: string, description: string | null, conditions: SegmentConditionsV2) {
    const response = await authFetch(`/api/studies/${studyId}/segments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, conditions }),
    })
    const segment = await response.json()
    if (!response.ok) throw new Error(segment.error || 'Could not save the segment. Try again.')
    setSavedSegments([...savedSegments, segment])
  }

  return (
    <>
      <CardSortSegmentDropdown
        activeSegmentId={activeSegmentId}
        activeSegmentName={savedSegments.find(({ id }) => id === activeSegmentId)?.name}
        segments={savedSegments}
        onApplySegment={applySegment}
        onClearSegment={clearSegment}
        onCreateSegment={() => setIsCreating(true)}
        onViewAllSegments={onViewAllSegments}
      />
      <CreateSegmentModal
        open={isCreating}
        onOpenChange={setIsCreating}
        onSave={save}
        studyType="ai_interview"
        questions={availableQuestions}
        urlTags={availableUrlTags}
        categoriesRange={categoriesRange}
        timeRange={timeRange}
      />
    </>
  )
}
