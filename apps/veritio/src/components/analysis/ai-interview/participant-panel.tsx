'use client'

import { useState } from 'react'
import { ArrowRight, MessagesSquare } from 'lucide-react'
import type { GuideDraft } from '@veritio/interview-engine'
import type { StudyFlowQuestionRow, StudyFlowResponseRow } from '@veritio/study-types'
import type { ParticipantDisplaySettings } from '@veritio/study-types/study-flow-types'
import { ParticipantDetailPanel, QuestionResponseCard, type DialogHandlers } from '@/components/analysis/shared'
import { Button } from '@/components/ui/button'
import { endingLabel, LANGUAGE_NAMES, statusLabel } from '@/lib/ai-interview/outcomes'
import { parseUrlTags } from '@/lib/utils/participant-display'
import { answeredCount } from '@/services/results/ai-interview'
import { OverLimitNote } from './marks'
import { NeedsHelpInterview } from './needs-help'
import type { ParticipantRow } from './participants-list'
import { Transcript, type Target } from './transcript'

interface ParticipantPanelProps {
  row: ParticipantRow
  guide: GuideDraft
  flowQuestions: StudyFlowQuestionRow[]
  flowResponses: StudyFlowResponseRow[]
  displaySettings: ParticipantDisplaySettings | null
  handlers: DialogHandlers
  onOpenInterview: (interviewId: string) => void
}

const HEADING = 'flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground'

export function ParticipantPanel({ row, guide, flowQuestions, flowResponses, displaySettings, handlers, onOpenInterview }: ParticipantPanelProps) {
  const { participant, person, interview, isExcluded } = row
  const [target, setTarget] = useState<Target & { interviewId: string }>()
  const answered = interview ? answeredCount(interview) : 0
  const total = interview?.questions.length ?? guide.questions.length
  const startedAt = interview?.startedAt ?? participant.started_at

  return (
    <ParticipantDetailPanel
      participantIndex={person.number}
      identifier={participant.identifier_value}
      participantId={participant.id}
      stats={{
        questionsAnswered: answered,
        questionsTotal: total,
        completionPercent: total === 0 ? 0 : Math.round((answered / total) * 100),
        timeTakenMs: interview?.activeMs ?? null,
        status: participant.status ?? 'in_progress',
        statusLabel: statusLabel(participant.status),
        startedAt: startedAt ? new Date(startedAt) : new Date(),
        completedAt: participant.completed_at ? new Date(participant.completed_at) : null,
      }}
      demographics={person.demographics}
      urlTags={parseUrlTags(participant.url_tags)}
      isExcluded={isExcluded}
      displaySettings={displaySettings}
      onClose={handlers.onClose}
      onNavigate={handlers.onNavigate}
      canNavigatePrev={handlers.canNavigatePrev}
      canNavigateNext={handlers.canNavigateNext}
      onToggleExclude={(exclude) => handlers.onToggleExclude?.(participant.id, exclude)}
      notice={
        <>
          {interview && <NeedsHelpInterview interview={interview} onGoTo={(position) => setTarget({ position, interviewId: interview.id })} />}
          <OverLimitNote status={participant.status} />
        </>
      }
    >
      <Questionnaire questions={flowQuestions} responses={flowResponses.filter(({ participant_id }) => participant_id === participant.id)} />

      <section className="space-y-4 border-t border-border/50 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={HEADING}>
            <MessagesSquare aria-hidden="true" className="size-4" />
            Interview
          </h3>
          {interview && !isExcluded && (
            <Button variant="outline" size="xs" className="focus-visible:bg-accent" onClick={() => onOpenInterview(interview.id)}>
              Open in Analysis
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
        </div>
        {interview ? (
          <>
            <p className="text-sm text-muted-foreground">{LANGUAGE_NAMES[interview.language]} · {endingLabel(interview.endReason)}</p>
            <Transcript interview={interview} person={person} guide={guide} target={target?.interviewId === interview.id ? target : undefined} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">They opened the link and have not started the interview.</p>
        )}
      </section>
    </ParticipantDetailPanel>
  )
}

const SECTIONS = [
  { id: 'screening', title: 'Screening questions' },
  { id: 'pre_study', title: 'Questions before the interview' },
  { id: 'post_study', title: 'Questions after the interview' },
]

function Questionnaire({ questions, responses }: { questions: StudyFlowQuestionRow[]; responses: StudyFlowResponseRow[] }) {
  const responseTo = new Map(responses.map((response) => [response.question_id, response]))
  return SECTIONS.map(({ id, title }) => {
    const asked = questions.filter(({ section }) => section === id)
    if (asked.length === 0) return null
    return (
      <section key={id} className="space-y-3 border-t border-border/50 pt-4">
        <h3 className={HEADING}>{title}</h3>
        {asked.map((question, index) => (
          <QuestionResponseCard key={question.id} question={question} response={responseTo.get(question.id)} index={index} />
        ))}
      </section>
    )
  })
}
