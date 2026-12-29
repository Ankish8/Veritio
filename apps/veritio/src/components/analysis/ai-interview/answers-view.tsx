'use client'

import { useMemo } from 'react'
import type { GuideDraft } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import type { InterviewResult, QuestionAnswer, QuestionResult } from '@/services/results/ai-interview'
import type { Person } from './people'
import { QuestionAnswers, counted } from './question-answers'
import { QuestionList } from './question-list'
import { questionName } from './question-name'
import { fold, foldQuery } from './search'

interface AnswersViewProps {
  questions: readonly QuestionResult[]
  /** The interviews the answers are from. */
  interviews: readonly InterviewResult[]
  guide: Pick<GuideDraft, 'questions'>
  people: ReadonlyMap<string, Person>
  query: string
  onClearQuery: () => void
  onShow: (answer: QuestionAnswer, buttonId: string) => void
}

const sectionId = (questionId: string) => `answers-${questionId}`

export function AnswersView({ questions, interviews, guide, people, query, onClearQuery, onShow }: AnswersViewProps) {
  const folded = useMemo(() => new Map(questions.flatMap(({ answers }) => answers.map((answer) => [answer, fold(answer.text)] as const))), [questions])
  const wanted = foldQuery(query)
  const found = useMemo(
    () => (wanted ? questions.map((question) => ({ ...question, answers: question.answers.filter((answer) => folded.get(answer)!.includes(wanted)) })).filter(({ answers }) => answers.length > 0) : questions),
    [questions, folded, wanted]
  )
  const hits = wanted ? found.reduce((sum, { answers }) => sum + answers.length, 0) : 0

  return (
    <div className="@container">
      <p role="status" className={wanted ? 'pb-4 text-sm text-muted-foreground' : 'sr-only'}>
        {wanted && (hits > 0 ? `${counted(hits, 'answer')} in ${counted(found.length, 'question')}` : `No answer contains “${query.trim()}”.`)}
      </p>
      {wanted && hits === 0 ? (
        <Button variant="outline" size="sm" className="focus-visible:bg-accent" onClick={onClearQuery}>Clear search</Button>
      ) : (
        <div className="@5xl:grid @5xl:grid-cols-[15rem_minmax(0,1fr)] @5xl:gap-10">
          <QuestionList
            questions={found.map(({ id, ask, answers }) => ({ id, name: questionName(id, guide), ask, answers: answers.length }))}
            sectionId={sectionId}
            onGoTo={goToQuestion}
          />
          <div className="min-w-0">
            {found.map((question) => (
              <QuestionAnswers
                key={question.id}
                id={sectionId(question.id)}
                name={questionName(question.id, guide)}
                question={question}
                interviews={interviews}
                people={people}
                query={query}
                onShow={onShow}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function goToQuestion(questionId: string) {
  const section = document.getElementById(sectionId(questionId))
  section?.scrollIntoView({ block: 'start' })
  section?.querySelector('h3')?.focus({ preventScroll: true })
}
