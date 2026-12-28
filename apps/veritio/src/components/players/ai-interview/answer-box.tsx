'use client'

import { useEffect, useLayoutEffect, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { BrandedButton } from '@/components/study-flow/player/step-layout'
import { Button } from '@/components/ui/button'
import { MAX_ANSWER_CHARS } from '@/lib/ai-interview/types'
import { cn } from '@/lib/utils'
import { AskFirst } from './ask-first'
import { focusOnLaptops, useTouchKeyboard } from './use-media'

const COUNT_FROM_CHARS = 4_500

/** The usual secondary color is a little too faint on the background of the box. */
const QUIET = { '--quiet': 'color-mix(in srgb, var(--style-text-secondary) 75%, var(--style-text-primary))' } as CSSProperties

interface AnswerBoxProps {
  boxRef: RefObject<HTMLTextAreaElement | null>
  draft: string
  onType: (text: string) => void
  /** False while an answer is on its way. They can go on typing. */
  canSend: boolean
  onSend: () => void
  /** Left out when there is nothing to skip. */
  onSkip?: () => void
}

export function AnswerBox({ boxRef, draft, onType, canSend, onSend, onSkip }: AnswerBoxProps) {
  const t = useTranslations('interview')
  const isTouch = useTouchKeyboard()
  const [isSkipping, setIsSkipping] = useState(false)

  const text = draft.trim()
  const charactersLeft = MAX_ANSWER_CHARS - text.length
  const isReady = canSend && text !== '' && charactersLeft >= 0

  useEffect(() => {
    // After a reload there can be a text in it already.
    boxRef.current?.setSelectionRange(MAX_ANSWER_CHARS, MAX_ANSWER_CHARS)
    focusOnLaptops(boxRef.current)
  }, [boxRef])

  // For browsers that can't size a text area by its content yet, such as Firefox.
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || CSS.supports('field-sizing', 'content')) return
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }, [draft, boxRef])

  const send = () => {
    if (isReady) onSend()
    boxRef.current?.focus()
  }

  const skip = () => {
    if (text) return setIsSkipping(true)
    onSkip?.()
    focusOnLaptops(boxRef.current)
  }

  const sendOnEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || isTouch) return
    // The Enter that picks a word while writing Japanese or Hindi. Safari only tells by the key code.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    send()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
      style={{
        ...QUIET,
        backgroundColor: 'var(--style-input-bg)',
        border: '1px solid var(--style-card-border)',
        borderRadius: 'var(--style-radius)',
      }}
    >
      <textarea
        ref={boxRef}
        rows={2}
        value={draft}
        onChange={(event) => onType(event.target.value)}
        onKeyDown={sendOnEnter}
        dir={draft ? 'auto' : undefined}
        autoComplete="off"
        placeholder={t('placeholder')}
        aria-label={t('answer')}
        aria-invalid={charactersLeft < 0}
        aria-describedby="answer-help"
        className="field-sizing-content block max-h-[34cqh] min-h-16 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-base leading-relaxed outline-none placeholder:text-(--quiet)! md:text-base"
        style={{ color: 'var(--style-text-primary)' }}
      />
      <div className="flex items-center gap-2 p-1.5">
        {onSkip && (
          <Button type="button" variant="ghost" className="px-2.5 focus-visible:bg-(--style-text-primary)/10" disabled={!canSend} onClick={skip}>
            {t('skip')}
          </Button>
        )}
        <p id="answer-help" className="ms-auto text-end text-xs text-(--quiet)">
          {charactersLeft < 0 ? (
            <span role="status" className="font-medium text-[color-mix(in_srgb,var(--destructive)_85%,var(--style-text-primary))]">
              {t('tooLong', { count: -charactersLeft })}
            </span>
          ) : text.length >= COUNT_FROM_CHARS ? (
            t('charactersLeft', { count: charactersLeft })
          ) : (
            <span className={cn('hidden', !isTouch && 'sm:inline')}>
              {t.rich('keys', {
                key: (name) => (
                  <kbd className="rounded border px-1 font-mono" style={{ borderColor: 'var(--style-card-border)' }}>
                    {name}
                  </kbd>
                ),
              })}
            </span>
          )}
        </p>
        {/* Holding on to the focus keeps the keyboard of a phone open. */}
        <span onMouseDown={(event) => event.preventDefault()}>
          <BrandedButton type="submit" size="default" disabled={!isReady} className="w-auto">
            {t('send')}
          </BrandedButton>
        </span>
      </div>

      <AskFirst
        isOpen={isSkipping}
        onOpenChange={setIsSkipping}
        title={t('skipTitle')}
        message={t('skipMessage')}
        confirm={t('skip')}
        cancel={t('keepWriting')}
        onConfirm={() => {
          onType('')
          onSkip?.()
        }}
        onClosed={() => (text ? boxRef.current?.focus() : focusOnLaptops(boxRef.current))}
      />
    </form>
  )
}
