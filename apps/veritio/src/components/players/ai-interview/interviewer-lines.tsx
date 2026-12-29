'use client'

import type { Ref } from 'react'
import { useTranslations } from 'next-intl'
import type { Language, Show } from '@veritio/interview-engine'
import type { InterviewTurn } from '@/lib/ai-interview/types'
import { lineLanguage } from './conversation'
import { QuestionShow } from './question-show'

interface InterviewerLinesProps {
  turns: readonly InterviewTurn[]
  /** After the first time, the side of the page tells who is speaking. */
  showsName: boolean
  language: Language
  shows: Record<string, Show>
  /** What they have to answer now, so the page can tell whether it is in view. */
  currentPosition: number | undefined
  currentRef: Ref<HTMLParagraphElement>
  helpRef: Ref<HTMLDivElement>
}

export function InterviewerLines({ turns, showsName, language, shows, currentPosition, currentRef, helpRef }: InterviewerLinesProps) {
  const t = useTranslations('interview')

  return (
    <>
      <p className={showsName ? 'mb-1.5 text-xs font-medium' : 'sr-only'} style={{ color: 'var(--style-text-secondary)' }}>
        {t('interviewer')}
      </p>
      <div className="space-y-2">
        {turns.map((turn) => {
          const { position, kind, text, questionId } = turn
          const written = {
            lang: lineLanguage(text, language),
            dir: 'auto',
            ref: position === currentPosition ? currentRef : undefined,
          }

          if (kind === 'question') {
            const show = questionId ? shows[questionId] : undefined
            return (
              <div key={position} className="pt-1.5 first:pt-0">
                <p
                  {...written}
                  className="w-fit max-w-[60ch] text-lg leading-snug font-semibold wrap-anywhere whitespace-pre-wrap"
                  style={{ color: 'var(--style-text-primary)' }}
                >
                  {text}
                </p>
                {show && <QuestionShow show={show} />}
              </div>
            )
          }
          if (kind === 'help' || kind === 'check_in') {
            return (
              <div
                key={position}
                ref={kind === 'help' ? helpRef : undefined}
                tabIndex={-1}
                className="p-4 outline-none"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--brand) 8%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--brand) 20%, transparent)',
                  borderRadius: 'var(--style-radius)',
                }}
              >
                <p {...written} className="leading-relaxed break-words whitespace-pre-wrap" style={{ color: 'var(--style-text-primary)' }}>
                  <WithLinks text={text} />
                </p>
              </div>
            )
          }
          return (
            <p
              key={position}
              {...written}
              className="w-fit max-w-[60ch] leading-relaxed wrap-anywhere whitespace-pre-wrap"
              style={{ color: kind === 'welcome' ? 'var(--style-text-secondary)' : 'var(--style-text-primary)' }}
            >
              {text}
            </p>
          )
        })}
      </div>
    </>
  )
}

/** Researchers write their own help message, and an address in it has to work with one tap. */
function WithLinks({ text }: { text: string }) {
  return text.split(/(https?:\/\/\S*[^\s.,;:!?)])/).map((part, index) =>
    index % 2 === 1 ? (
      <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="py-1 underline underline-offset-2 focus-visible:bg-(--style-text-primary)/10">
        {part}
      </a>
    ) : (
      part
    )
  )
}
