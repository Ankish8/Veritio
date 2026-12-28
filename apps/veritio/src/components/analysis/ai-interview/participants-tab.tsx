'use client'

import { useMemo } from 'react'
import type { Participant, StudyFlowQuestionRow, StudyFlowResponseRow } from '@veritio/study-types'
import {
  ParticipantsTabContainerBase,
  standardStatusFilterConfig,
  type StandardStatusFilter,
  type StatusFilterConfig,
} from '@/components/analysis/shared'
import { statusLabel } from '@/lib/ai-interview/outcomes'
import { segmentResponses } from '@/services/results/ai-interview'
import { InterviewParticipantsList, type InterviewParticipantsListProps } from './participants-list'

const STATUS_FILTERS: StatusFilterConfig<StandardStatusFilter> = {
  ...standardStatusFilterConfig,
  options: standardStatusFilterConfig.options.map((option) =>
    option.value === 'abandoned' || option.value === 'in_progress' ? { ...option, label: statusLabel(option.value) } : option
  ),
}

interface InterviewParticipantsTabProps extends Omit<InterviewParticipantsListProps, 'statusFilter'> {
  /** Everyone, because this is where excluded people are included again. */
  participants: Participant[]
  flowQuestions: StudyFlowQuestionRow[]
  flowResponses: StudyFlowResponseRow[]
  initialTab: 'list' | 'segments'
  onTabChange: (tab: 'list' | 'segments') => void
  statusFilter: string
  onStatusFilterChange: (filter: string) => void
}

export function InterviewParticipantsTab({ initialTab, onTabChange, statusFilter, onStatusFilterChange, ...list }: InterviewParticipantsTabProps) {
  const { studyId, participants, interviews, flowQuestions, flowResponses } = list
  const responses = useMemo(() => segmentResponses(interviews), [interviews])

  return (
    <ParticipantsTabContainerBase<StandardStatusFilter>
      studyId={studyId}
      studyType="ai_interview"
      participants={participants}
      flowQuestions={flowQuestions}
      flowResponses={flowResponses}
      initialTab={initialTab}
      onTabChange={onTabChange}
      statusFilter={statusFilter as StandardStatusFilter}
      onStatusFilterChange={onStatusFilterChange}
      statusFilterConfig={STATUS_FILTERS}
      segmentConfig={{ categoriesRange: { min: 0, max: 0 } }}
      segmentListResponses={responses}
      renderParticipantsList={({ statusFilter: current }) => <InterviewParticipantsList {...list} statusFilter={current as StandardStatusFilter} />}
    />
  )
}
