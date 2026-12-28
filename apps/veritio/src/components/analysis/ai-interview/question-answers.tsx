'use client'

import { useRef, useState } from 'react'
import { CLOSING_ID } from '@veritio/interview-engine'
import { usePagination } from '@veritio/ui'
import { TextVisualizationPagination } from '@/components/analysis/card-sort/questionnaire/response-visualizations/text-visualization/text-visualization-pagination'
import { outcomeWording } from '@/lib/ai-interview/outcomes'
import type { InterviewResult, QuestionAnswer, QuestionResult } from '@/services/results/ai-interview'
import { AnswerItem } from './answer-item'
import { langOf } from './lang-of'
import type { Person } from './people'

interface QuestionAnswersProps {
  id: string
  name: string
  question: QuestionResult
  interviews: readonly InterviewResult[]
  people: ReadonlyMap<string, Person>
  query: string
  onShow: (answer: QuestionAnswer, buttonId: string) => void
}

const PER_PAGE = 10

export function QuestionAnswers({ id, name, question, interviews, people, query, onShow }: QuestionAnswersProps) {
  const section = useRef<HTMLElement>(null)
  const page = usePagination(question.answers, { defaultPageSize: PER_PAGE })
  const [pagedQuery, setPagedQuery] = useState(query)
  const summary = query ? counted(question.answers.length, 'answer') : [counted(question.answers.length, 'answer'), ...withoutAnswer(question, interviews)].join(' · ')

  if (query !== pagedQuery) {
    setPagedQuery(query)
    page.setPage(1)
  }

  function turnTo(turn: () => void) {
    turn()
    section.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <section ref={section} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-36 border-b border-border py-8 first:pt-0 last:border-b-0">
      {/* The browser holds the place of what it sees first. New answers come in below the heading, so that has to be an answer. */}
      <div className="space-y-1 [overflow-anchor:none]">
        <h3 id={`${id}-title`} tabIndex={-1} className="space-y-1">
          <span className="block text-sm font-semibold">{name}</span>
          <span className="block text-lg font-medium wrap-anywhere" lang={langOf(question.ask)}>{question.ask}</span>
        </h3>
        <p className="text-sm text-muted-foreground">{summary}</p>
        {question.reworded && <p className="text-sm text-muted-foreground">You changed this question while people were answering, so some were asked in other words.</p>}
        {!question.inGuide && <p className="text-sm text-muted-foreground">You took this question out of the guide after people had answered it.</p>}
      </div>

      {question.answers.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">Nobody has answered this question yet.</p>
      ) : (
        <ul role="list" className="mt-2 divide-y divide-border/60">
          {page.items.map((answer) => (
            <AnswerItem
              key={answer.interviewId}
              answer={answer}
              person={people.get(answer.participantId)!}
              query={query}
              showButtonId={`${id}-${answer.interviewId}`}
              onShow={() => onShow(answer, `${id}-${answer.interviewId}`)}
            />
          ))}
        </ul>
      )}

      {question.answers.length > PER_PAGE && (
        <TextVisualizationPagination
          pageSize={page.pageSize}
          showingRange={page.showingRange}
          hasNextPage={page.hasNextPage}
          hasPreviousPage={page.hasPreviousPage}
          onPageSizeChange={(size) => turnTo(() => page.setPageSize(size))}
          onNextPage={() => turnTo(page.nextPage)}
          onPreviousPage={() => turnTo(page.previousPage)}
        />
      )}
    </section>
  )
}

export function counted(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** Why the others are not among the answers, in the words used everywhere else: "2 skipped", "1 not asked". */
function withoutAnswer({ id, answers }: QuestionResult, interviews: readonly InterviewResult[]): string[] {
  const answered = new Set(answers.map(({ interviewId }) => interviewId))
  const reasons = new Map<string, number>()
  for (const interview of interviews) {
    const question = interview.questions.find((candidate) => candidate.id === id)
    // The closing question is in nobody's guide, and has no outcome.
    if ((!question && id !== CLOSING_ID) || answered.has(interview.id)) continue
    const wasAsked = interview.turns.some(({ questionId }) => questionId === id)
    const outcome = question ? question.outcome : wasAsked ? 'declined' : null
    const { label } = outcomeWording(outcome, wasAsked)
    reasons.set(label, (reasons.get(label) ?? 0) + 1)
  }
  return [...reasons].map(([label, count]) => `${count} ${label.toLowerCase()}`)
}
