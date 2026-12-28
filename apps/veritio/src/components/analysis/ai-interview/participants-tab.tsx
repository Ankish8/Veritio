'use client'

import { useMemo } from 'react'
import type { Participant, StudyFlowQuestionRow, StudyFlowResponseRow } from '@veritio/study-types'
import {
  ParticipantsTabContainerBase,
  standardStatusFilterConfig,
  type StatusFilterOption,
} from '@/components/analysis/shared'
import { OVER_LIMIT, statusLabel } from '@/lib/ai-interview/outcomes'
import { segmentResponses } from '@/services/results/ai-interview'
import { InterviewParticipantsList, type InterviewParticipantsListProps, type InterviewStatusFilter } from './participants-list'

const FILTERS = standardStatusFilterConfig.options.map((option): StatusFilterOption<InterviewStatusFilter> =>
  option.value === 'abandoned' || option.value === 'in_progress' ? { ...option, label: statusLabel(option.value) } : option
)
const OVER_LIMIT_FILTER: StatusFilterOption<InterviewStatusFilter> = {
  value: OVER_LIMIT,
  label: statusLabel(OVER_LIMIT),
  getCount: (participants) => participants.filter(({ status }) => status === OVER_LIMIT).length,
}
/** Most studies never get there, so it only shows up when someone did. */
const FILTERS_OVER_LIMIT = FILTERS.flatMap((option) => (option.value === 'completed' ? [option, OVER_LIMIT_FILTER] : [option]))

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
  const isOverLimit = statusFilter === OVER_LIMIT || participants.some(({ status }) => status === OVER_LIMIT)
  const responses = useMemo(() => segmentResponses(interviews), [interviews])

  return (
    <ParticipantsTabContainerBase<InterviewStatusFilter>
      studyId={studyId}
      studyType="ai_interview"
      participants={participants}
      flowQuestions={flowQuestions}
      flowResponses={flowResponses}
      initialTab={initialTab}
      onTabChange={onTabChange}
      statusFilter={statusFilter as InterviewStatusFilter}
      onStatusFilterChange={onStatusFilterChange}
      statusFilterConfig={{ ...standardStatusFilterConfig, options: isOverLimit ? FILTERS_OVER_LIMIT : FILTERS }}
      segmentConfig={{ categoriesRange: { min: 0, max: 0 } }}
      segmentListResponses={responses}
      renderParticipantsList={({ statusFilter: current }) => <InterviewParticipantsList {...list} statusFilter={current as InterviewStatusFilter} />}
    />
  )
}
