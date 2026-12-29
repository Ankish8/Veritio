import { ChevronRight } from 'lucide-react'
import type { GuideDraft } from '@veritio/interview-engine'
import type { QuestionResult } from '@/services/results/ai-interview'
import { langOf } from './lang-of'
import { questionName } from './question-name'

interface AnswersPerQuestionProps {
  questions: readonly QuestionResult[]
  guide: Pick<GuideDraft, 'questions'>
  finished: number
  onOpen: (questionId: string) => void
}

/** How many of the people who finished said something to each question. A click leads to what they said. */
export function AnswersPerQuestion({ questions, guide, finished, onOpen }: AnswersPerQuestionProps) {
  if (finished === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Answers show up here when someone completes the interview.</p>
  }
  return (
    <ol role="list" className="@container -mx-2">
      {questions.map(({ id, ask, answers, skipped, noAnswer }) => {
        const asked = Math.max(answers.length + skipped + noAnswer, 1)
        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen(id)}
              className="group grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-4 gap-y-1.5 rounded-md px-2 py-2.5 text-left text-sm hover:bg-accent focus-visible:bg-accent @2xl:grid-cols-[minmax(0,1fr)_14rem_5rem_1rem]"
            >
              <span className="line-clamp-2 wrap-anywhere">
                <span className="text-muted-foreground">{questionName(id, guide)}: </span>
                <span lang={langOf(ask)}>{ask}</span>
              </span>
              <span aria-hidden="true" className="order-last col-span-full h-2 overflow-hidden rounded-r bg-primary/15 @2xl:order-none @2xl:col-span-1">
                <span className="block h-full rounded-r bg-primary" style={{ width: `${(answers.length / asked) * 100}%` }} />
              </span>
              <span className="text-right tabular-nums text-muted-foreground">
                {answers.length} of {asked}
                <span className="sr-only"> answered. Show the answers.</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
            </button>
          </li>
        )
      })}
    </ol>
  )
}
