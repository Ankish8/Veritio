'use client'

import { useEffect, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { LOGO_SIZE_DEFAULT } from '@/components/builders/shared/types'
import { Progress } from '@/components/ui/progress'
import { useBranding } from '@/stores/study-flow-player'
import { useHeightAboveKeyboard } from './use-height-above-keyboard'

interface InterviewFrameProps {
  title: string
  /** From 0 to 1. */
  progress: number
  actions?: ReactNode
  children: ReactNode
}

/** Fills the screen, so the answer box stays where it is while the conversation scrolls. */
export function InterviewFrame({ title, progress, actions, children }: InterviewFrameProps) {
  const branding = useBranding()
  const height = useHeightAboveKeyboard()

  // On a sideways phone the keyboard can leave the box they type in below the visible part.
  useEffect(() => {
    if (height !== null) document.activeElement?.scrollIntoView({ block: 'nearest' })
  }, [height])

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-x-0 top-0 h-full [container-type:size]" style={height === null ? undefined : { height }}>
        <div className="mx-auto flex h-full max-w-3xl flex-col sm:px-6 [@container_(min-height:560px)]:max-sm:p-3 [@container_(min-height:700px)]:sm:py-8">
          {branding?.logo?.url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logo.url}
              alt=""
              className="mx-auto mb-4 hidden max-w-[200px] shrink-0 object-contain [@container_(min-height:700px)]:block"
              style={{ height: branding.logoSize || LOGO_SIZE_DEFAULT }}
            />
          )}
          {/* With too little height for everything, such as above the keyboard of a sideways phone, all of it scrolls. */}
          <section
            className="flex min-h-0 flex-1 flex-col overflow-hidden sm:max-h-170 [@container_(max-height:340px)]:overflow-y-auto"
            style={{
              backgroundColor: 'var(--style-content-surface-bg-fallback, var(--style-card-bg))',
              background: 'var(--style-content-surface-bg, var(--style-card-bg))',
              backdropFilter: 'var(--style-content-surface-backdrop-filter, none)',
              WebkitBackdropFilter: 'var(--style-content-surface-backdrop-filter, none)',
              border: '1px solid var(--style-card-border)',
              borderRadius: 'var(--style-radius)',
              boxShadow: 'var(--style-shadow), 0 1px 3px 0 rgba(0, 0, 0, 0.02)',
            }}
          >
            <header className="flex min-h-13 shrink-0 items-center gap-1 ps-4 pe-2 sm:ps-6 sm:pe-3">
              <h1 className="me-auto text-sm font-medium tabular-nums" style={{ color: 'var(--style-text-secondary)' }}>
                {title}
              </h1>
              {actions}
            </header>
            <Progress value={progress * 100} branded aria-hidden className="shrink-0 rounded-none motion-reduce:*:transition-none rtl:-scale-x-100" />
            {children}
          </section>
        </div>
      </div>
    </div>
  )
}

/** Shown until the first question is there. */
export function InterviewLoading() {
  const t = useTranslations('interview')
  return (
    <InterviewFrame title={t('opening')} progress={0}>
      <div className="flex flex-1 items-center justify-center">
        <Dots />
      </div>
    </InterviewFrame>
  )
}

export function Dots() {
  return (
    <span aria-hidden className="flex gap-1.5" style={{ color: 'var(--style-text-secondary)' }}>
      {[0, 200, 400].map((delay) => (
        <span
          key={delay}
          className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  )
}
