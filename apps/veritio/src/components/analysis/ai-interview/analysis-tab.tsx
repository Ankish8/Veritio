'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { MessagesSquare, Users } from 'lucide-react'
import type { GuideDraft } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSegment } from '@/contexts/segment-context'
import { useDebounce } from '@/hooks/use-debounce'
import { answersByQuestion, type InterviewResult, type QuestionAnswer } from '@/services/results/ai-interview'
import { AnswersView, goToQuestion } from './answers-view'
import { InterviewsView } from './interviews-view'
import { EveryoneExcluded, NothingHere } from './nothing-here'
import type { Person } from './people'
import { counted } from './question-answers'
import { findHits } from './search'
import { SegmentPicker } from './segment-picker'
import type { Visit } from './visit'

interface InterviewAnalysisTabProps {
  studyId: string
  guide: GuideDraft
  /** Without the ones that are excluded. */
  interviews: readonly InterviewResult[]
  people: ReadonlyMap<string, Person>
  subTab: string | undefined
  onSubTabChange: (subTab: string) => void
  /** Kept in the address of the page. */
  openInterviewId: string | null
  onOpenInterviewIdChange: (id: string | null) => void
  visit: Visit | null
  onVisitChange: (visit: Visit | null) => void
  onNavigateToSegments: () => void
}

export function InterviewAnalysisTab({
  studyId,
  guide,
  interviews,
  people,
  subTab,
  onSubTabChange,
  openInterviewId,
  onOpenInterviewIdChange,
  visit,
  onVisitChange,
  onNavigateToSegments,
}: InterviewAnalysisTabProps) {
  const active = subTab === 'interviews' ? 'interviews' : 'answers'
  const [typed, setTyped] = useState('')
  // Not useDeferredValue: React holds that back until the router has loaded the page again, which every click here starts.
  const query = useDebounce(typed, 150)
  const searchBox = useRef<HTMLInputElement>(null)
  const interviewsTab = useRef<HTMLButtonElement>(null)
  const segmentPicker = useRef<HTMLDivElement>(null)
  const { filteredParticipantIds, clearSegment } = useSegment()

  const shown = useMemo(() => (filteredParticipantIds ? interviews.filter(({ participantId }) => filteredParticipantIds.has(participantId)) : interviews), [interviews, filteredParticipantIds])
  const finished = useMemo(() => shown.filter(({ participantId }) => people.get(participantId)?.status === 'completed'), [shown, people])
  const questions = useMemo(() => answersByQuestion(finished, guide), [finished, guide])

  useEffect(() => {
    if (active !== 'answers' || !visit) return
    if (visit.questionId) goToQuestion(visit.questionId)
    else if (visit.from) returnToButton(visit.from)
  }, [active, visit])

  function changeTab(next: string) {
    if (next === 'interviews') onVisitChange(null)
    onSubTabChange(next)
  }

  function open(next: Visit | null) {
    onVisitChange(next && { from: visit?.from, ...next })
    onOpenInterviewIdChange(next?.interviewId ?? null)
  }

  function showInInterview({ interviewId, turns }: QuestionAnswer, buttonId: string) {
    const said = turns.filter(({ role }) => role === 'participant')
    const turn = said.find(({ text }) => findHits(text, query).length > 0) ?? said[0]
    const interview = finished.find(({ id }) => id === interviewId)!
    open({ interviewId, target: { position: interview.turns.indexOf(turn) }, from: buttonId })
    onSubTabChange('interviews')
  }

  function clearSearch() {
    setTyped('')
    searchBox.current?.focus()
  }

  function showInterviews() {
    // A tab opens when it gets the focus.
    interviewsTab.current?.focus()
  }

  function showEveryone() {
    clearSegment()
    segmentPicker.current?.querySelector('button')?.focus()
  }

  if (interviews.length === 0) return <EveryoneExcluded />

  const emptySegment = shown.length === 0 && (
    <NothingHere icon={Users} title="No interviews in this segment" action={<Button variant="outline" className="focus-visible:bg-accent" onClick={showEveryone}>Show everyone</Button>}>
      Nobody in this segment has started the interview.
    </NothingHere>
  )

  return (
    <Tabs value={active} onValueChange={changeTab} className="gap-4">
      <h2 className="sr-only">Analysis</h2>
      <p className="text-sm text-muted-foreground">
        Analyzing <span className="font-medium text-foreground">{counted(guide.questions.length, 'question')}</span> from{' '}
        <span className="font-medium text-foreground">{counted(finished.length, 'completed interview')}</span>
      </p>

      <div className="z-10 -mx-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-background px-4 py-2 sm:-mx-6 sm:px-6 md:sticky md:top-[52px]">
        <TabsList variant="underline">
          <TabsTrigger variant="underline" value="answers">Answers</TabsTrigger>
          <TabsTrigger ref={interviewsTab} variant="underline" value="interviews">Interviews</TabsTrigger>
        </TabsList>
        <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
          <SearchInput
            ref={searchBox}
            aria-label="Search what people said"
            placeholder="Search what people said"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-10"
            containerClassName="min-w-48 flex-1 sm:max-w-xs"
          />
          <div ref={segmentPicker}>
            <SegmentPicker studyId={studyId} onViewAllSegments={onNavigateToSegments} />
          </div>
        </div>
      </div>

      <TabsContent value="answers" keepMounted tabIndex={-1}>
        {emptySegment ||
          (finished.length === 0 ? (
            <NothingHere icon={MessagesSquare} title="No completed interviews yet" action={<Button variant="outline" className="focus-visible:bg-accent" onClick={showInterviews}>Show interviews</Button>}>
              Answers show up here when someone completes the interview. The ones that are still going on or ended early are in the list of interviews.
            </NothingHere>
          ) : (
            <AnswersView questions={questions} interviews={finished} guide={guide} people={people} query={query} onClearQuery={clearSearch} onShow={showInInterview} />
          ))}
      </TabsContent>

      <TabsContent value="interviews" tabIndex={-1}>
        {emptySegment || (
          <InterviewsView
            interviews={shown}
            guide={guide}
            people={people}
            query={query}
            onClearQuery={clearSearch}
            openId={openInterviewId}
            visit={visit}
            onOpen={open}
            onBackToAnswers={visit?.from ? () => changeTab('answers') : undefined}
          />
        )}
      </TabsContent>
    </Tabs>
  )
}

/** Whoever comes back to the answers is at the same answer again. On the tab itself, the arrow keys must go on working. */
function returnToButton(id: string) {
  const button = document.getElementById(id)
  button?.scrollIntoView({ block: 'center' })
  if (document.activeElement?.getAttribute('role') !== 'tab') button?.focus({ preventScroll: true })
}
