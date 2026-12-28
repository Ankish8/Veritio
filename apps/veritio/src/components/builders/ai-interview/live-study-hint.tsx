'use client'

import { Info } from 'lucide-react'
import { guideProblems } from '@veritio/interview-engine'
import { useAiInterviewGuide } from '@/stores/study-builder'
import { useStudyMetaStore } from '@/stores/study-meta-store'
import { useAfterWriting } from './use-after-writing'

/** Says when a change reaches participants. They only ever get a finished guide, so one gap holds back all other changes too. */
export function LiveStudyHint() {
  const isLive = useStudyMetaStore(({ meta }) => meta.status === 'active')
  const isHeldBack = useAfterWriting(guideProblems(useAiInterviewGuide()).some(({ level }) => level === 'error'))

  return (
    <div role="status">
      {isLive && (
        <p className="mb-8 flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          {isHeldBack
            ? 'This study is live. Participants get the last finished version until the gaps below are filled.'
            : "This study is live. Changes reach new participants about a minute after the last edit. Interviews that have already started don't change."}
        </p>
      )}
    </div>
  )
}
