'use client'

import { memo } from 'react'
import { getStudyTypeDisplay } from '@/lib/plugins/study-type-icons'

export interface StudyTypeIconProps {
  studyType: string
  /**
   * Study settings. Required to tell "Website Prototype Test" from "Web App
   * Test" — they share the `live_website_test` type and differ only by mode.
   */
  settings?: unknown
}

export const StudyTypeIcon = memo(function StudyTypeIcon({ studyType, settings }: StudyTypeIconProps) {
  const { icon: Icon, label } = getStudyTypeDisplay(studyType, settings)

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <Icon className="h-4 w-4" />
      {label}
    </span>
  )
})
