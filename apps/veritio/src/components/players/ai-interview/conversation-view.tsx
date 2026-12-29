'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import type { Show } from '@veritio/interview-engine'
import type { InterviewTurn, InterviewView } from '@/lib/ai-interview/types'
import { getOptimizedImgProps } from '@/lib/optimized-image'
import { groupTurns, lineLanguage, type SentStep } from './conversation'
import { Dots } from './interview-frame'
import { InterviewerLines } from './interviewer-lines'
import { useIsHidden, useNewLinesInView } from './use-conversation-scroll'
import { focusOnLaptops, useReducedMotion } from './use-media'

const TAKES_LONGER_AFTER_MS = 7_000

interface ConversationViewProps {
  view: InterviewView
  sent: SentStep | null
  waiting: boolean
  hasProblem: boolean
  newFrom: number
  shows: Record<string, Show>
  helpRef: RefObject<HTMLDivElement | null>
}

export function ConversationView({ view, sent, waiting, hasProblem, newFrom, shows, helpRef }: ConversationViewProps) {
  const t = useTranslations('interview')
  const scroll = useReducedMotion() ? 'instant' : 'smooth'
  const area = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLParagraphElement>(null)
  const { turns, language } = view

  const unconfirmed: InterviewTurn[] =
    sent?.event.type === 'answer'
      ? [{ position: sent.seen, role: 'participant', kind: 'answer', text: sent.event.text, questionId: null }]
      : []
  const groups = groupTurns([...turns, ...unconfirmed])
  // The question from the guide or a follow-up: whatever they have to answer now.
  const asked = view.status === 'ended' ? undefined : turns.filter(({ role }) => role === 'interviewer').at(-1)

  useNewLinesInView(area, { newest: turns.length, sending: sent !== null, hasProblem, scroll })
  const isAskedHidden = useIsHidden(area, current, asked?.position)

  return (
    // Both interview languages run from left to right, also on an Arabic page.
    <div dir="ltr" className="relative flex min-h-0 flex-1 flex-col [@container_(max-height:340px)]:min-h-40 [@container_(max-height:340px)]:shrink-0">
      {asked && isAskedHidden && (
        <PinnedQuestion
          text={asked.text}
          language={lineLanguage(asked.text, language)}
          show={asked.questionId ? shows[asked.questionId] : undefined}
          onOpen={() => {
            focusOnLaptops(area.current)
            current.current?.scrollIntoView({ block: 'center', behavior: scroll })
          }}
        />
      )}
      <div
        ref={area}
        role="log"
        aria-live="off"
        aria-label={t('conversation')}
        tabIndex={0}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-5 focus-visible:inset-shadow-[0_0_0_1px_var(--style-text-secondary)] sm:px-6 [@container_(max-height:340px)]:overscroll-auto"
      >
        <div className="mt-auto flex flex-col gap-6">
          {groups.map((group, index) => {
            const [{ position, role, text }] = group
            const isNew = position >= newFrom && !waiting
            return (
              <div
                key={position}
                data-new={isNew && role === 'interviewer' ? '' : undefined}
                className="animate-in duration-300 fade-in-0 motion-reduce:animate-none"
              >
                {role === 'participant' ? (
                  <Answer text={text} isUnsent={hasProblem && position === sent?.seen} />
                ) : (
                  <InterviewerLines
                    turns={group}
                    showsName={index === 0}
                    language={language}
                    shows={shows}
                    currentPosition={asked?.position}
                    currentRef={current}
                    helpRef={helpRef}
                  />
                )}
              </div>
            )
          })}
          {waiting && <Writing />}
        </div>
      </div>
    </div>
  )
}

function Answer({ text, isUnsent }: { text: string; isUnsent: boolean }) {
  const t = useTranslations('interview')
  return (
    <div className="ms-auto w-fit max-w-[85%]">
      <span className="sr-only">{t('you')}: </span>
      <p
        dir="auto"
        lang={lineLanguage(text, 'en') === 'hi' ? 'hi' : undefined}
        className="border border-transparent px-4 py-2.5 leading-relaxed break-words whitespace-pre-wrap"
        style={{ backgroundColor: 'var(--style-bg-muted)', borderRadius: 'var(--style-radius)', color: 'var(--style-text-primary)' }}
      >
        {text}
      </p>
      {isUnsent && <p className="mt-1 text-end text-xs text-destructive">{t('notSent')}</p>}
    </div>
  )
}

function Writing() {
  const t = useTranslations('interview')
  const [takesLonger, setTakesLonger] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setTakesLonger(true), TAKES_LONGER_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="flex min-h-6 items-center gap-3 text-sm" style={{ color: 'var(--style-text-secondary)' }}>
      <Dots />
      <span className="sr-only">{t('writing')}</span>
      <bdi role="status">{takesLonger && t('takesLonger')}</bdi>
    </div>
  )
}

interface PinnedQuestionProps {
  text: string
  language: string
  show?: Show
  onOpen: () => void
}

/** The question stays readable while they look at something else. It lies on top, so nothing moves. */
function PinnedQuestion({ text, language, show, onOpen }: PinnedQuestionProps) {
  const t = useTranslations('interview')
  return (
    <button
      type="button"
      onClick={onOpen}
      className="absolute inset-x-0 top-0 z-10 flex min-h-12 animate-in items-center gap-3 border-b border-(--style-border-muted) px-4 py-2 text-start text-sm font-medium fade-in-0 focus-visible:border-(--style-text-primary) motion-reduce:animate-none sm:px-6 [@container_(max-height:340px)]:hidden"
      style={{
        backgroundColor: 'var(--style-content-surface-bg-fallback, var(--style-card-bg))',
        color: 'var(--style-text-primary)',
      }}
    >
      {show?.kind === 'image' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img {...getOptimizedImgProps(show.url, { width: 96, sizes: '36px' })} alt="" className="size-9 shrink-0 rounded object-cover" />
      )}
      <span className="sr-only">{t('goToQuestion')}: </span>
      <span dir="auto" lang={language} className="line-clamp-2 wrap-anywhere">
        {text}
      </span>
    </button>
  )
}
