'use client'

import { CompletionDisplay, TimeDisplay } from '@/components/analysis/shared'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PublicInterviewNumbers } from '@/services/results/ai-interview-public'

export function PublicInterviewOverview({ participants, completed, times }: PublicInterviewNumbers) {
  return (
    <section>
      <h2 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">Participants</h2>
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <CompletionDisplay completed={completed} total={participants} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Time taken</CardTitle>
          </CardHeader>
          <CardContent>
            <TimeDisplay avgMs={0} times={times} />
            {times.length > 0 && <p className="mt-2 text-center text-xs text-muted-foreground">Breaks don’t count.</p>}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
