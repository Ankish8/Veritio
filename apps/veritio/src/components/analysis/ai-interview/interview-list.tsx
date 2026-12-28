'use client'

import { useEffect, useRef } from 'react'
import { formatDate, formatTime, cn } from '@/lib/utils'
import type { InterviewResult } from '@/services/results/ai-interview'
import { Highlighted } from './highlighted'
import { answeredOf } from './interview-facts'
import { NeedsHelpBadge, UnfinishedBadge } from './marks'
import type { Person } from './people'

interface InterviewListProps {
  interviews: readonly InterviewResult[]
  people: ReadonlyMap<string, Person>
  query: string
  openId: string | undefined
  onOpen: (interview: InterviewResult) => void
}

export function InterviewList({ interviews, people, query, openId, onOpen }: InterviewListProps) {
  const open = useRef<HTMLLIElement>(null)

  useEffect(() => {
    open.current?.scrollIntoView({ block: 'nearest' })
  }, [openId])

  return (
    <ul role="list" className="-mx-3 space-y-0.5 @3xl:max-h-[calc(100dvh-14rem)] @3xl:overflow-y-auto">
      {interviews.map((interview) => {
        const person = people.get(interview.participantId)!
        const isOpen = interview.id === openId
        return (
          <li key={interview.id} ref={isOpen ? open : undefined}>
            <button
              type="button"
              id={listItemId(interview.id)}
              aria-current={isOpen || undefined}
              onClick={() => onOpen(interview)}
              className={cn('group w-full cursor-pointer space-y-1 rounded-md px-3 py-2.5 text-left hover:bg-accent focus-visible:bg-accent', isOpen && '@3xl:bg-muted')}
            >
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 truncate text-sm font-medium underline-offset-2 group-focus-visible:underline"><Highlighted text={person.name} query={query} /></span>
                <UnfinishedBadge status={person.status} />
                {interview.mayNeedHelp && <NeedsHelpBadge />}
              </span>
              <span className="block text-xs text-muted-foreground">
                {[formatDate(interview.startedAt), formatTime(interview.activeMs), answeredOf(interview)].join(' · ')}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function listItemId(interviewId: string): string {
  return `interview-${interviewId}`
}
