'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import type { TestDisplaySettings } from '@veritio/analysis-shared'
import { displaySettingsOf, InterviewAnalysisTab, InterviewOverview, InterviewParticipantsTab, peopleById, type Visit } from '@/components/analysis/ai-interview'
import { SharingTab } from '@/components/analysis/card-sort'
import { ResultsPageShell } from '@/components/analysis/shared'
import type { OpenAnalysis } from '@/components/analysis/shared/results-page-shell/results-page-shell'
import { DownloadsTabSkeleton } from '@/components/dashboard/skeletons'
import { useExcludedParticipants } from '@/hooks/analysis'
import { withoutExcluded } from '@/services/results/ai-interview'
import type { InterviewOverviewData } from '@/services/results/ai-interview-overview'

const InterviewDownloadsTab = dynamic(
  () => import('@/components/analysis/ai-interview/downloads-tab').then((m) => ({ default: m.InterviewDownloadsTab })),
  { ssr: false, loading: () => <DownloadsTabSkeleton /> }
)

interface AiInterviewResultsContentProps {
  results: InterviewOverviewData
  projectId: string
  projectName: string
  studyId: string
  hasResponses: boolean
  onEndStudy: () => Promise<void>
  initialExcludedIds?: string[]
}

export function AiInterviewResultsContent({ results, projectId, projectName, studyId, hasResponses, onEndStudy, initialExcludedIds }: AiInterviewResultsContentProps) {
  const { study, guide, flowQuestions } = results
  const displaySettings = useMemo(() => displaySettingsOf(study.settings), [study.settings])
  const testSettings = useMemo<TestDisplaySettings>(
    () => ({ type: 'ai_interview', settings: { language: guide.language, minutes: guide.minutes, questions: guide.questions.length } }),
    [guide]
  )
  const people = useMemo(() => peopleById(results.participants, displaySettings), [results.participants, displaySettings])

  const { excludedIds } = useExcludedParticipants(studyId, initialExcludedIds)
  const excludedKey = [...excludedIds].sort().join()
  const { interviews, participants, flowResponses, metrics } = useMemo(() => withoutExcluded(results, new Set(excludedKey.split(','))), [results, excludedKey])
  // Someone who left early may have answered the questions before the interview.
  const countedResponses = useMemo(() => flowResponses.filter(({ participant_id }) => people.get(participant_id)?.status === 'completed'), [flowResponses, people])

  const [visit, setVisit] = useState<Visit | null>(null)
  const goToWith = (onOpenAnalysis: OpenAnalysis) => (next: Visit) => {
    setVisit(next)
    onOpenAnalysis(next.interviewId ? 'interviews' : 'answers', next.interviewId)
  }

  return (
    <ResultsPageShell
      studyId={studyId}
      projectId={projectId}
      projectName={projectName}
      studyTitle={study.title}
      studyType="ai_interview"
      studyStatus={study.status}
      shareCode={study.share_code}
      studyDescription={study.description}
      createdAt={study.created_at ?? ''}
      launchedAt={study.launched_at}
      testSettings={testSettings}
      hasResponses={hasResponses}
      onEndStudy={onEndStudy}
      flowQuestions={flowQuestions}
      flowResponses={countedResponses}
      participants={participants}
      defaultAnalysisSubTab="answers"
      renderOverviewContent={({ onOpenAnalysis }) => (
        <InterviewOverview guide={guide} interviews={interviews} participants={participants} metrics={metrics} people={people} onGoTo={goToWith(onOpenAnalysis)} />
      )}
      renderParticipantsContent={({ onOpenAnalysis, ...tab }) => (
        <InterviewParticipantsTab
          {...tab}
          studyId={studyId}
          guide={guide}
          participants={results.participants}
          interviews={results.interviews}
          people={people}
          flowQuestions={flowQuestions}
          flowResponses={results.flowResponses}
          displaySettings={displaySettings}
          onGoTo={goToWith(onOpenAnalysis)}
        />
      )}
      renderAnalysisContent={({ initialSubTab, onSubTabChange, selectedTaskId, onSelectedTaskIdChange, onNavigateToSegments }) => (
        <InterviewAnalysisTab
          studyId={studyId}
          guide={guide}
          interviews={interviews}
          people={people}
          subTab={initialSubTab}
          onSubTabChange={onSubTabChange!}
          openInterviewId={selectedTaskId ?? null}
          onOpenInterviewIdChange={onSelectedTaskIdChange!}
          visit={visit}
          onVisitChange={setVisit}
          onNavigateToSegments={onNavigateToSegments}
        />
      )}
      renderDownloadsContent={() => (
        <div className="space-y-6">
          <SharingTab studyId={studyId} shareCode={study.share_code} studyStatus={study.status} studyType={study.study_type} />
          <InterviewDownloadsTab
            studyId={studyId}
            studyTitle={study.title}
            guide={guide}
            interviews={interviews}
            participants={participants}
            people={people}
            flowQuestions={flowQuestions}
            flowResponses={flowResponses}
          />
        </div>
      )}
    />
  )
}
