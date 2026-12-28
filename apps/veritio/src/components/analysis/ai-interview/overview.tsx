'use client'

import { useMemo } from 'react'
import type { GuideDraft } from '@veritio/interview-engine'
import type { Participant } from '@veritio/study-types'
import { CompletionDisplay, DeviceInfoDisplay, TimeDisplay } from '@/components/analysis/shared'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { answersByQuestion, type InterviewMetrics, type InterviewResult } from '@/services/results/ai-interview'
import { AnswersPerQuestion } from './answers-per-question'
import { NeedsHelpList } from './needs-help'
import { EveryoneExcluded } from './nothing-here'
import type { Person } from './people'
import type { Visit } from './visit'

interface InterviewOverviewProps {
  guide: GuideDraft
  /** Like the participants and the numbers, without the ones that are excluded. */
  interviews: readonly InterviewResult[]
  participants: Participant[]
  metrics: InterviewMetrics
  people: ReadonlyMap<string, Person>
  onGoTo: (visit: Visit) => void
}

export function InterviewOverview({ guide, interviews, participants, metrics, people, onGoTo }: InterviewOverviewProps) {
  const finished = useMemo(() => interviews.filter(({ participantId }) => people.get(participantId)?.status === 'completed'), [interviews, people])
  const questions = useMemo(() => answersByQuestion(finished, guide), [finished, guide])
  const times = useMemo(() => finished.map(({ activeMs }) => activeMs), [finished])

  if (participants.length === 0) return <EveryoneExcluded />

  return (
    <div className="space-y-6 sm:space-y-8">
      <NeedsHelpList
        interviews={interviews}
        nameOf={({ participantId }) => people.get(participantId)!.name}
        onOpen={(interviewId) => onGoTo({ interviewId })}
      />

      <section>
        <h2 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">Participants</h2>
        <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          <OverviewCard title="Completion" note={othersNote(metrics)}>
            <CompletionDisplay completed={metrics.completedParticipants} total={metrics.totalParticipants} />
          </OverviewCard>
          <OverviewCard title="Time taken" note={lengthNote(finished, guide.minutes)}>
            <TimeDisplay avgMs={metrics.averageDurationMs} times={times} />
          </OverviewCard>
          <OverviewCard title="Device Info" className="sm:col-span-2 lg:col-span-1">
            <DeviceInfoDisplay participants={participants as React.ComponentProps<typeof DeviceInfoDisplay>['participants']} />
          </OverviewCard>
        </div>
      </section>

      <section>
        <h2 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">Questions</h2>
        <OverviewCard title="Answers per question">
          <AnswersPerQuestion questions={questions} guide={guide} finished={finished.length} onOpen={(questionId) => onGoTo({ questionId })} />
        </OverviewCard>
      </section>
    </div>
  )
}

function OverviewCard({ title, note, className, children }: { title: string; note?: string | null; className?: string; children: React.ReactNode }) {
  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {children}
        {note && <p className="mt-2 text-center text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  )
}

function othersNote({ totalParticipants, completedParticipants, abandonedParticipants, overLimitParticipants }: InterviewMetrics): string | null {
  const inProgress = totalParticipants - completedParticipants - abandonedParticipants
  const others = [abandonedParticipants > 0 && `${abandonedParticipants} left early`, inProgress > 0 && `${inProgress} in progress`].filter(Boolean).join(', ')
  const overLimit = overLimitParticipants > 0 && `Not counted: ${overLimitParticipants} finished after your plan’s response limit was reached.`
  return [others, overLimit].filter(Boolean).join('. ') || null
}

function lengthNote(finished: readonly InterviewResult[], minutes: number): string | null {
  if (finished.length === 0) return null
  const outOfTime = finished.filter(({ endReason }) => endReason === 'time_up').length
  return `Planned for ${minutes} minutes. Breaks don’t count.${outOfTime > 0 ? ` ${outOfTime} of ${finished.length} ran out of time.` : ''}`
}
