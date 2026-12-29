'use client'

import type { GuideDraft } from '@veritio/interview-engine'
import type { Participant, StudyFlowQuestionRow, StudyFlowResponseRow } from '@veritio/study-types'
import { DownloadsTabBase, type ExportOption } from '@/components/analysis/shared'
import { Button } from '@/components/ui/button'
import { useSegment } from '@/contexts/segment-context'
import { useAiFollowupExportOption } from '@/hooks/use-ai-followup-export'
import { statusLabel } from '@/lib/ai-interview/outcomes'
import { ANSWER_HEADERS, answerRows, TRANSCRIPT_HEADERS, transcriptRows } from '@/lib/export/ai-interviews'
import { downloadCSV, formatCSV } from '@/lib/export/csv'
import { exportSurveyParticipantData, exportSurveyRawResponses } from '@/lib/export/survey'
import { createExportFilename } from '@/lib/export/utils'
import type { InterviewResult } from '@/services/results/ai-interview'
import type { Person } from './people'

interface InterviewDownloadsTabProps {
  studyId: string
  studyTitle: string
  guide: GuideDraft
  /** Like the participants and the responses, without the people who are excluded. */
  interviews: readonly InterviewResult[]
  participants: Participant[]
  people: ReadonlyMap<string, Person>
  flowQuestions: StudyFlowQuestionRow[]
  flowResponses: StudyFlowResponseRow[]
}

export function InterviewDownloadsTab({ studyId, studyTitle, guide, interviews, participants, people, flowQuestions, flowResponses }: InterviewDownloadsTabProps) {
  const { filteredParticipantIds, clearSegment } = useSegment()
  const included = participants.filter(({ id }) => !filteredParticipantIds || filteredParticipantIds.has(id))
  const includedIds = filteredParticipantIds && new Set(included.map(({ id }) => id))
  const oldestFirst = interviews.filter(({ participantId }) => !includedIds || includedIds.has(participantId)).reverse()
  const finished = oldestFirst.filter(({ participantId }) => people.get(participantId)?.status === 'completed')
  const aiFollowups = useAiFollowupExportOption({ studyId, studyTitle, filteredParticipantIds: includedIds })

  const survey = { questions: flowQuestions, responses: flowResponses, participants: included.map((participant) => ({ ...participant, status: statusLabel(participant.status) })) }
  const optionsFor = (name: string) => ({ format: 'csv' as const, filename: createExportFilename(studyTitle, name, 'csv'), studyTitle, filteredParticipantIds: includedIds })

  const options: ExportOption[] = [
    {
      id: 'answers',
      title: 'Answers',
      description: 'One row per person and question, with follow-ups and outcome. Completed interviews only.',
      disabled: finished.length === 0,
      onDownload: () => {
        const rows = finished.flatMap((interview) => answerRows(interview, guide).map((row) => [interview.participantId, people.get(interview.participantId)!.name, ...row]))
        downloadCSV(optionsFor('answers').filename, formatCSV([['Participant ID', 'Participant', ...ANSWER_HEADERS], ...rows]))
      },
    },
    {
      id: 'transcripts',
      title: 'Transcripts',
      description: 'Everything that was said, with times. Includes interviews that don’t count.',
      disabled: oldestFirst.length === 0,
      onDownload: () => {
        const rows = oldestFirst.flatMap((interview) => {
          const { name, status } = people.get(interview.participantId)!
          return transcriptRows(interview).map((row) => [interview.participantId, name, statusLabel(status), ...row])
        })
        downloadCSV(optionsFor('transcripts').filename, formatCSV([['Participant ID', 'Participant', 'Status', ...TRANSCRIPT_HEADERS], ...rows]))
      },
    },
    {
      id: 'participants',
      title: 'Participants',
      description: 'Status, times, location and link tags. One row per person.',
      disabled: included.length === 0,
      onDownload: () => exportSurveyParticipantData(survey, optionsFor('participants')),
    },
    ...(flowQuestions.length > 0
      ? [
          {
            id: 'questionnaire',
            title: 'Questionnaire answers',
            description: 'Your own questions before and after the interview. One row per person.',
            disabled: flowResponses.length === 0,
            onDownload: () => exportSurveyRawResponses(survey, optionsFor('questionnaire')),
          },
        ]
      : []),
    ...(aiFollowups ? [aiFollowups] : []),
  ]

  return (
    <div className="space-y-4">
      {filteredParticipantIds && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          <p className="flex-1">Only the people in the current segment are in these files.</p>
          <Button variant="outline" size="sm" className="focus-visible:bg-accent" onClick={clearSegment}>Include everyone</Button>
        </div>
      )}
      <DownloadsTabBase studyType="ai_interview" exportOptions={options} title="Download the interviews" description="Spreadsheet files for Excel, Google Sheets or your own analysis." />
    </div>
  )
}
