'use client'

import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Show } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useTheme } from '@/components/study-flow/player/theme-provider'
import { getOptimizedImgProps } from '@/lib/optimized-image'
import { cn } from '@/lib/utils'

/** The picture or the link that goes with a question. */
export function QuestionShow({ show }: { show: Show }) {
  const [failed, setFailed] = useState(false)
  return show.kind === 'image' && !failed ? (
    <Picture show={show} onFail={() => setFailed(true)} />
  ) : (
    <LinkCard show={show} failed={failed} />
  )
}

function Picture({ show, onFail }: { show: Show; onFail: () => void }) {
  const t = useTranslations()
  const { resolvedTheme } = useTheme()

  return (
    <figure className="mt-3 w-full max-w-md">
      <Dialog>
        <DialogTrigger
          aria-label={[t('interview.enlarge'), show.label].filter(Boolean).join(': ')}
          className="flex h-[min(16rem,34cqh)] w-full cursor-zoom-in items-center justify-center overflow-hidden border border-(--style-border-muted) focus-visible:border-(--style-text-primary)"
          style={{ backgroundColor: 'var(--style-bg-muted)', borderRadius: 'var(--style-radius)' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            {...getOptimizedImgProps(show.url, { width: 640, sizes: '(max-width: 640px) 100vw, 448px' })}
            alt=""
            onError={onFail}
            className="size-full object-contain"
          />
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          showCloseButton={false}
          className={cn('text-foreground max-w-[min(100%,72rem)] md:w-auto', resolvedTheme === 'dark' && 'dark')}
        >
          <DialogTitle dir="auto" className={cn(!show.label && 'sr-only')}>
            {show.label || t('interview.enlarge')}
          </DialogTitle>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            {...getOptimizedImgProps(show.url, { width: 1600, sizes: '96vw' })}
            alt={show.label}
            className="mx-auto max-h-[72dvh] max-w-full object-contain"
          />
          <DialogClose asChild>
            <Button variant="outline" className="justify-self-end focus-visible:border-foreground">
              {t('common.close')}
            </Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
      {show.label && (
        <figcaption dir="auto" className="mt-1.5 text-sm break-words" style={{ color: 'var(--style-text-secondary)' }}>
          {show.label}
        </figcaption>
      )}
    </figure>
  )
}

function LinkCard({ show, failed }: { show: Show; failed: boolean }) {
  const t = useTranslations('interview')
  const host = URL.canParse(show.url) ? new URL(show.url).hostname.replace(/^www\./, '') : show.url

  return (
    <div className="mt-3 w-fit max-w-full">
      {failed && (
        <p className="mb-2 text-sm" style={{ color: 'var(--style-text-secondary)' }}>
          <bdi>{t('imageFailed')}</bdi>
        </p>
      )}
      <a
        href={show.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-11 items-center gap-3 border border-(--style-card-border) px-4 py-2.5 transition-colors hover:border-(--style-text-secondary) focus-visible:border-(--style-text-primary)"
        style={{ borderRadius: 'var(--style-radius)' }}
      >
        <span className="min-w-0">
          <span dir="auto" className="block font-medium break-words" style={{ color: 'var(--style-text-primary)' }}>
            {show.label || host}
          </span>
          {show.label && (
            <span dir="ltr" className="block truncate text-sm" style={{ color: 'var(--style-text-secondary)' }}>
              {host}
            </span>
          )}
        </span>
        <ExternalLink aria-hidden className="ms-auto size-4 shrink-0" style={{ color: 'var(--style-text-secondary)' }} />
        <span className="sr-only">({t('newTab')})</span>
      </a>
    </div>
  )
}
