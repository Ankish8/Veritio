'use client'

import { AlertTriangle, Clock } from 'lucide-react'
import { estimateMinutes, guideProblems, type GuideDraft } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'

interface InterviewTimeProps {
  guide: GuideDraft
  onChangeMinutes: (minutes: number) => void
}

/** What the questions need, next to what is allowed. */
export function InterviewTime({ guide, onChangeMinutes }: InterviewTimeProps) {
  const needed = estimateMinutes(guide)
  const tooLong = guideProblems(guide).find(({ code }) => code === 'too_long')
  const { step, max } = GUIDE_LIMITS.minutes
  const enough = Math.ceil(needed / step) * step

  return (
    <div role="status" className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {tooLong ? (
        <>
          <span className="flex items-start gap-2 text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {tooLong.message}
          </span>
          {enough <= max && (
            <Button
              variant="outline"
              size="xs"
              className="focus-visible:border-foreground"
              onClick={() => onChangeMinutes(enough)}
            >
              Allow {enough} minutes
            </Button>
          )}
        </>
      ) : (
        <span className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4 shrink-0" aria-hidden />
          About {needed} of {guide.minutes} minutes
        </span>
      )}
    </div>
  )
}
