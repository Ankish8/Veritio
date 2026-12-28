'use client'

import { useId, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { writtenIn } from './guide-language'
import { pastedPoints } from './question-text'
import { useFocusAfterRender } from './use-focus-after-render'

interface CoversFieldProps {
  covers: string[]
  onChange: (covers: string[]) => void
  hasFollowUps: boolean
}

/** A short list: Enter starts the next point, Backspace in an empty one removes it, and a pasted list is split up. */
export function CoversField({ covers, onChange, hasFollowUps }: CoversFieldProps) {
  const id = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const focusAfterRender = useFocusAfterRender()
  const isFull = covers.length >= GUIDE_LIMITS.covers

  const change = (next: string[], focusedIndex: number) => {
    const points = next.slice(0, GUIDE_LIMITS.covers)
    focusAfterRender(() => {
      const fields = listRef.current?.querySelectorAll('input')
      return fields?.[Math.min(focusedIndex, points.length - 1)] ?? addRef.current
    })
    onChange(points)
  }

  const addAfter = (index: number) => change([...covers.slice(0, index + 1), '', ...covers.slice(index + 1)], index + 1)

  const remove = (index: number) =>
    change(
      covers.filter((_, position) => position !== index),
      Math.max(index - 1, 0)
    )

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!isFull && covers[index].trim()) addAfter(index)
    } else if (event.key === 'Backspace' && !covers[index]) {
      event.preventDefault()
      remove(index)
    }
  }

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    const points = pastedPoints(event.clipboardData.getData('text'))
    if (points.length < 2) return
    event.preventDefault()
    const kept = covers.filter((cover, position) => position < index || (position === index && cover.trim()))
    const added = points.map((point) => point.slice(0, GUIDE_LIMITS.cover))
    change([...kept, ...added, ...covers.slice(index + 1)], kept.length + added.length - 1)
  }

  return (
    <div role="group" aria-labelledby={id} aria-describedby={`${id}-hint`} className="space-y-2">
      <div className="space-y-1">
        <Label id={id}>
          What a good answer covers
          <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hasFollowUps
            ? "The AI interviewer asks about these when they don't come up."
            : "The AI interviewer won't ask about these, because follow-ups are off."}{' '}
          Participants never see them.
        </p>
      </div>
      {covers.length > 0 && (
        <ul ref={listRef} role="list" className="space-y-2">
          {covers.map((cover, index) => (
            <li key={index} className="flex items-center gap-1">
              <Input
                value={cover}
                onChange={(event) =>
                  onChange(covers.map((current, position) => (position === index ? event.target.value : current)))
                }
                onKeyDown={(event) => handleKeyDown(event, index)}
                onPaste={(event) => handlePaste(event, index)}
                lang={writtenIn(cover)}
                maxLength={GUIDE_LIMITS.cover}
                placeholder={index === 0 ? 'For example: which app they used' : 'Another point'}
                className="text-base sm:text-sm"
                aria-label={`Point ${index + 1}`}
              />
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground focus-visible:bg-accent focus-visible:text-foreground"
                onClick={() => remove(index)}
                aria-label={`Remove point ${index + 1}`}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {isFull ? (
        <p className="text-xs text-muted-foreground">That is the most: {GUIDE_LIMITS.covers} points for each question.</p>
      ) : (
        <Button
          ref={addRef}
          variant="ghost"
          size="xs"
          className="-ml-2 px-2 text-muted-foreground hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground"
          onClick={() => addAfter(covers.length - 1)}
        >
          <Plus />
          Add a point
        </Button>
      )}
    </div>
  )
}
