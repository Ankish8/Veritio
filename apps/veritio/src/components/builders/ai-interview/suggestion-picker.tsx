'use client'

import { useState } from 'react'
import type { DraftQuestion } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DialogFooter } from '@/components/ui/dialog'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { writtenIn } from './guide-language'
import { QuestionBadges } from './question-badges'
import { SUGGESTIONS_BODY } from './suggestions-body'

interface SuggestionPickerProps {
  suggestions: DraftQuestion[]
  /** How many questions the guide has already. */
  existing: number
  onAdd: (questions: DraftQuestion[]) => void
  onReplace: (questions: DraftQuestion[]) => void
  onRetry: () => void
}

const count = (questions: number) => `${questions} ${questions === 1 ? 'question' : 'questions'}`

export function SuggestionPicker({ suggestions, existing, onAdd, onReplace, onRetry }: SuggestionPickerProps) {
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set())
  const picked = suggestions.filter(({ id }) => !left.has(id))
  const room = GUIDE_LIMITS.questions - existing
  const isTooMany = picked.length > room

  const toggle = (id: string) => {
    const next = new Set(left)
    if (!next.delete(id)) next.add(id)
    setLeft(next)
  }

  return (
    <>
      <div className={SUGGESTIONS_BODY}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {picked.length} of {suggestions.length} picked
          </p>
          <Button
            variant="ghost"
            size="xs"
            className="px-2 focus-visible:bg-accent"
            onClick={() => setLeft(new Set(picked.length > 0 ? suggestions.map(({ id }) => id) : []))}
          >
            {picked.length > 0 ? 'Pick none' : 'Pick all'}
          </Button>
        </div>
        <ul role="list" className="space-y-2">
          {suggestions.map((question) => (
            <li key={question.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50 has-[:focus-visible]:border-foreground">
                <Checkbox
                  className="mt-0.5"
                  checked={!left.has(question.id)}
                  onCheckedChange={() => toggle(question.id)}
                />
                <span className="min-w-0 flex-1 space-y-1">
                  <span lang={writtenIn(question.ask)} className="block text-sm font-medium">
                    {question.ask}
                  </span>
                  {question.covers.length > 0 && (
                    <span className="block text-xs text-muted-foreground">Covers: {question.covers.join(', ')}</span>
                  )}
                </span>
                <QuestionBadges question={question} />
              </label>
            </li>
          ))}
        </ul>
      </div>
      {isTooMany && (
        <p role="status" className="text-sm text-destructive">
          A guide has room for {count(GUIDE_LIMITS.questions)}.{' '}
          {room > 0 ? `Pick ${room} or fewer, or replace yours.` : 'Yours is full, so you can only replace them.'}
        </p>
      )}
      <DialogFooter>
        <Button variant="ghost" className="focus-visible:bg-accent sm:-ml-3 sm:mr-auto sm:px-3" onClick={onRetry}>
          Suggest others
        </Button>
        {existing > 0 && (
          <Button
            variant="outline"
            className="focus-visible:border-foreground"
            disabled={picked.length === 0}
            onClick={() => onReplace(picked)}
          >
            Replace my {count(existing)}
          </Button>
        )}
        <Button
          className="focus-visible:bg-foreground/75"
          disabled={picked.length === 0 || isTooMany}
          onClick={() => onAdd(picked)}
        >
          Add {count(picked.length)}
        </Button>
      </DialogFooter>
    </>
  )
}
