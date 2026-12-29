'use client'

import { useEffect, useMemo, useRef } from 'react'
import { CLOSING_ID, type GuideDraft } from '@veritio/interview-engine'
import { outcomeWording } from '@/lib/ai-interview/outcomes'
import { cn } from '@/lib/utils'
import type { InterviewResult } from '@/services/results/ai-interview'
import { clock, questionsNotAsked, transcriptParts, type TranscriptLine } from '@/services/results/ai-interview-transcript'
import { CoveredPoints } from './covered-points'
import { Highlighted } from './highlighted'
import { langOf } from './lang-of'
import { NeedsHelpBadge, OutcomeBadge } from './marks'
import type { Person } from './people'
import { questionName } from './question-name'

/** A line to go to, by its place among everything that was said. A new object goes there again. */
export interface Target {
  position: number
}

interface TranscriptProps {
  interview: InterviewResult
  person: Person
  guide: Pick<GuideDraft, 'questions'>
  query?: string
  target?: Target
}

export function Transcript({ interview, person, guide, query = '', target }: TranscriptProps) {
  const parts = useMemo(() => transcriptParts(interview), [interview])
  const notAsked = useMemo(() => questionsNotAsked(interview), [interview])
  const targetRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    if (!target) return
    targetRef.current?.scrollIntoView({ block: 'center' })
    targetRef.current?.focus({ preventScroll: true })
  }, [target])

  return (
    <div className="space-y-8">
      {parts.map(({ questionId, question, lines }) => (
        <section key={lines[0].position} className="space-y-4">
          {questionId && (
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold">{questionName(questionId, guide)}</h4>
              {questionId !== CLOSING_ID && <OutcomeBadge outcome={question?.outcome ?? null} wasAsked />}
              {question && <CoveredPoints question={question} />}
            </div>
          )}
          <ol role="list" className="space-y-4">
            {lines.map((line) => (
              <Line
                key={line.position}
                ref={line.position === target?.position ? targetRef : undefined}
                isTarget={line.position === target?.position}
                line={line}
                name={person.name}
                query={query}
              />
            ))}
          </ol>
        </section>
      ))}

      {notAsked.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <h4 className="text-sm font-semibold">{interview.status === 'ended' ? 'Not asked' : 'Not asked yet'}</h4>
          <ul role="list" className="space-y-3">
            {notAsked.map(({ id, ask, outcome }) => (
              <li key={id} className="space-y-0.5 text-sm wrap-anywhere">
                <p>{questionName(id, guide)}: <span lang={langOf(ask)}>{ask}</span></p>
                <p className="text-muted-foreground">{outcomeWording(outcome, false).explains}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

interface LineProps {
  line: TranscriptLine
  name: string
  query: string
  isTarget: boolean
  ref?: React.Ref<HTMLLIElement>
}

function Line({ line: { role, kind, text, atMs }, name, query, isTarget, ref }: LineProps) {
  const isParticipant = role === 'participant'
  return (
    <li ref={ref} tabIndex={isTarget ? -1 : undefined} className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        <span className={cn('font-medium', isParticipant && 'text-foreground')}>{isParticipant ? name : 'AI interviewer'}</span>
        <span className="tabular-nums">{clock(atMs)}</span>
        {(kind === 'check_in' || kind === 'help') && <NeedsHelpBadge />}
      </div>
      <p
        lang={langOf(text)}
        className={cn(
          'whitespace-pre-wrap text-sm leading-relaxed wrap-anywhere',
          isParticipant && 'rounded-lg border border-transparent bg-muted/60 px-3 py-2',
          isTarget && 'border-primary/50 bg-primary/5'
        )}
      >
        <Highlighted text={text} query={isParticipant ? query : ''} />
      </p>
    </li>
  )
}
