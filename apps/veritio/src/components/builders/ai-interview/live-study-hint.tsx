'use client'

import { Info } from 'lucide-react'
import { guideProblems } from '@veritio/interview-engine'
import { useAiInterviewGuide } from '@/stores/study-builder'
import { useStudyMetaStore } from '@/stores/study-meta-store'
import { useAfterWriting } from './use-after-writing'

/** Participants only ever get a finished guide, so one gap in a live study holds back all other changes too. */
export function LiveStudyHint() {
  const isLive = useStudyMetaStore(({ meta }) => meta.status === 'active')
  const hasGaps = guideProblems(useAiInterviewGuide()).some(({ level }) => level === 'error')
  const isShown = useAfterWriting(hasGaps) && isLive

  return (
    <div role="status">
      {isShown && (
        <p className="mb-8 flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          This study is live. Participants get the last finished version until the gaps below are filled.
        </p>
      )}
    </div>
  )
}
