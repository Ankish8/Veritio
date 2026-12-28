'use client'

import { useState } from 'react'
import { ArrowRight, Copy, CornerDownRight } from 'lucide-react'
import type { QuestionAnswer } from '@/services/results/ai-interview'
import { answerParts } from './answer-parts'
import { copyText } from './copy-text'
import { Highlighted } from './highlighted'
import { langOf } from './lang-of'
import { OutcomeBadge } from './marks'
import type { Person } from './people'
import { excerpt } from './search'

interface AnswerItemProps {
  answer: QuestionAnswer
  person: Person
  query: string
  showButtonId: string
  onShow: () => void
}

const ACTION = 'inline-flex cursor-pointer items-center gap-1 rounded py-1 hover:text-foreground focus-visible:text-foreground focus-visible:underline focus-visible:underline-offset-4'

export function AnswerItem({ answer, person, query, showButtonId, onShow }: AnswerItemProps) {
  const [isOpen, setIsOpen] = useState(false)
  const parts = answerParts(answer.turns).map(({ asked, said }) => ({ asked, said, short: said && excerpt(said.text, query) }))
  const isLong = parts.some(({ short }) => short && (short.cutBefore || short.cutAfter))

  return (
    <li className="grid gap-x-8 gap-y-2 py-4 @2xl:grid-cols-[10rem_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @2xl:block @2xl:space-y-1">
        <p className="truncate text-sm font-medium">{person.name}</p>
        {person.detail && <p className="truncate text-xs text-muted-foreground">{person.detail}</p>}
        {answer.outcome !== 'answered' && answer.outcome !== null && <OutcomeBadge outcome={answer.outcome} wasAsked />}
      </div>

      <div className="min-w-0 max-w-prose space-y-2">
        <div className="space-y-2 text-sm leading-relaxed wrap-anywhere">
          {parts.map(({ asked, said, short }, index) => (
            <div key={index} className="space-y-1">
              {asked.map(({ text }, position) => (
                <p key={position} className="flex gap-1.5 text-xs leading-relaxed text-muted-foreground">
                  <CornerDownRight aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                  <span className="sr-only">AI interviewer:</span>
                  <span lang={langOf(text)}>{text}</span>
                </p>
              ))}
              {said && short && (
                <p className="whitespace-pre-wrap" lang={langOf(said.text)}>
                  {!isOpen && short.cutBefore && '… '}
                  <Highlighted text={isOpen ? said.text : short.text} query={query} />
                  {!isOpen && short.cutAfter && ' …'}
                </p>
              )}
              {!said && <p className="text-xs italic text-muted-foreground">No answer</p>}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
          {isLong && (
            <button type="button" className={ACTION} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
              {isOpen ? 'Show less' : 'Show more'}
            </button>
          )}
          <button type="button" className={ACTION} onClick={() => copyText(answer.text, 'Answer copied')}>
            <Copy aria-hidden="true" className="size-3" />
            Copy answer
            <span className="sr-only">of {person.name}</span>
          </button>
          <button type="button" id={showButtonId} className={ACTION} onClick={onShow}>
            Show in interview
            <span className="sr-only">with {person.name}</span>
            <ArrowRight aria-hidden="true" className="size-3" />
          </button>
        </div>
      </div>
    </li>
  )
}
