'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import type { GuideDraft } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { InterviewResult } from '@/services/results/ai-interview'
import { transcriptText } from '@/services/results/ai-interview-transcript'
import { copyText } from './copy-text'
import { interviewFacts } from './interview-facts'
import { InterviewList, listItemId } from './interview-list'
import { NotCountedBadge, OverLimitNote } from './marks'
import { NeedsHelpInterview } from './needs-help'
import type { Person } from './people'
import { counted } from './question-answers'
import { findHits, fold, foldQuery } from './search'
import { Transcript, type Target } from './transcript'
import type { Visit } from './visit'

interface InterviewsViewProps {
  interviews: readonly InterviewResult[]
  guide: Pick<GuideDraft, 'questions'>
  people: ReadonlyMap<string, Person>
  query: string
  onClearQuery: () => void
  /** Null shows the list where there is only room for one of the two. */
  openId: string | null
  visit: Visit | null
  onOpen: (visit: Visit | null) => void
  /** Only after "Show in interview". */
  onBackToAnswers?: () => void
}

export function InterviewsView({ interviews, guide, people, query, onClearQuery, openId, visit, onOpen, onBackToAnswers }: InterviewsViewProps) {
  const texts = useMemo(() => new Map(interviews.map((interview) => [interview.id, searchable(interview, people.get(interview.participantId)!)])), [interviews, people])
  const wanted = foldQuery(query)
  const found = useMemo(() => interviews.filter(({ id }) => texts.get(id)!.includes(wanted)), [interviews, texts, wanted])
  const [shownId, setShownId] = useState<string>()
  // Without a choice it is the newest one, and stays that one when newer interviews come in.
  const interview = interviews.find(({ id }) => id === openId) ?? found.find(({ id }) => id === shownId) ?? found[0]
  if (interview && interview.id !== shownId) setShownId(interview.id)
  // Where there is only room for one of the two, a search without a hit in the open interview shows the list
  const isChosen = interview?.id === openId && found.includes(interview)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!visit?.interviewId || visit.target) return
    heading.current?.scrollIntoView({ block: 'nearest' })
    if (!visit.keepFocus) heading.current?.focus({ preventScroll: true })
  }, [visit])

  if (!interview) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm text-muted-foreground">No interview contains “{query.trim()}”.</p>
        <Button variant="outline" size="sm" className="focus-visible:bg-accent" onClick={onClearQuery}>Clear search</Button>
      </div>
    )
  }

  const person = people.get(interview.participantId)!
  const place = found.indexOf(interview)

  function backToList() {
    onOpen(null)
    requestAnimationFrame(() => {
      const item = document.getElementById(listItemId(interview.id))
      item?.scrollIntoView({ block: 'center' })
      item?.focus({ preventScroll: true })
    })
  }

  return (
    <div className="@container">
      <div className="@3xl:grid @3xl:grid-cols-[17rem_minmax(0,1fr)] @3xl:gap-10">
        <div className={cn('space-y-2 @3xl:sticky @3xl:top-36 @3xl:block @3xl:self-start', isChosen && 'hidden')}>
          <p role="status" className="text-sm text-muted-foreground">{counted(found.length, 'interview')}{query && ` with “${query.trim()}”`}</p>
          <InterviewList interviews={found} people={people} query={query} openId={interview.id} onOpen={(chosen) => onOpen({ interviewId: chosen.id, target: firstHit(chosen, query) })} />
        </div>

        <article aria-labelledby="open-interview" className={cn('min-w-0 max-w-3xl space-y-6 @3xl:block', !isChosen && 'hidden')}>
          <div className={cn('flex flex-wrap gap-2', !onBackToAnswers && '@3xl:hidden')}>
            {onBackToAnswers && (
              <Button variant="outline" size="xs" className="focus-visible:bg-accent" onClick={onBackToAnswers}>
                <ArrowLeft aria-hidden="true" />
                Back to answers
              </Button>
            )}
            <Button variant="outline" size="xs" className="focus-visible:bg-accent @3xl:hidden" onClick={backToList}>
              <ArrowLeft aria-hidden="true" />
              All interviews
            </Button>
          </div>

          <header className="space-y-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 @3xl:flex-nowrap">
              <h3 id="open-interview" ref={heading} tabIndex={-1} className="flex min-w-0 scroll-mt-52 flex-wrap items-center gap-2 text-lg font-medium wrap-anywhere">
                {person.name}
                <NotCountedBadge status={person.status} />
              </h3>
              <div className="-ml-2 flex shrink-0 items-center gap-1 @3xl:ml-0">
                <Button variant="ghost" size="xs" className="focus-visible:bg-accent" onClick={() => copyText(transcriptText(interview, person.name), 'Transcript copied')}>
                  <Copy aria-hidden="true" />
                  Copy transcript
                </Button>
                <Button variant="ghost" size="icon-xs" className="focus-visible:bg-accent" aria-label="Previous interview" disabled={place <= 0} onClick={() => onOpen({ interviewId: found[place - 1].id, keepFocus: true })}>
                  <ChevronLeft />
                </Button>
                {place !== -1 && <span role="status" className="text-xs tabular-nums text-muted-foreground"><span className="sr-only">{person.name}, </span>{place + 1} of {found.length}</span>}
                <Button variant="ghost" size="icon-xs" className="focus-visible:bg-accent" aria-label="Next interview" disabled={place === -1 || place === found.length - 1} onClick={() => onOpen({ interviewId: found[place + 1].id, keepFocus: true })}>
                  <ChevronRight />
                </Button>
              </div>
            </div>
            {person.detail && <p className="text-sm text-muted-foreground wrap-anywhere">{person.detail}</p>}
            <p className="text-sm text-muted-foreground">{interviewFacts(interview)}</p>
          </header>

          <NeedsHelpInterview interview={interview} onGoTo={(position) => onOpen({ interviewId: interview.id, target: { position } })} />
          <OverLimitNote status={person.status} />
          <Transcript interview={interview} person={person} guide={guide} query={query} target={isChosen ? visit?.target : undefined} />
        </article>
      </div>
    </div>
  )
}

/** Names count as well, because that is how someone looks for a person. */
function searchable({ turns }: InterviewResult, { name, detail }: Person): string {
  const said = turns.filter(({ role }) => role === 'participant').map(({ text }) => text)
  return fold([name, detail, ...said].join(' | '))
}

function firstHit({ turns }: InterviewResult, query: string): Target | undefined {
  const position = turns.findIndex(({ role, text }) => role === 'participant' && findHits(text, query).length > 0)
  return position === -1 ? undefined : { position }
}
