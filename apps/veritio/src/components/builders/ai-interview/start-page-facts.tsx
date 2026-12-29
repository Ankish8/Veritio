'use client'

import { InterviewFacts } from '@/components/players/ai-interview/interview-facts'
import { StudyPreviewTranslationsProvider } from '@/i18n/study-preview-translations-provider'
import { useAiInterviewGuide } from '@/stores/study-builder'

/** The part of the start page that researchers can't change, in the words participants read. */
export function StartPageFacts() {
  const { minutes, language } = useAiInterviewGuide()

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium leading-none">Always below your text</p>
      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 text-sm">
        <StudyPreviewTranslationsProvider>
          <InterviewFacts minutes={minutes} language={language} />
        </StudyPreviewTranslationsProvider>
      </div>
      <p className="text-xs text-muted-foreground">
        Participants agree to this, so it can&apos;t be changed. The length comes from the Interview tab.
      </p>
    </div>
  )
}
