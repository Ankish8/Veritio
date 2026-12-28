'use client'

import { Clock, CloudCog, DoorOpen, Languages, MessagesSquare, Users } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { InterviewSummary } from '@/lib/ai-interview/types'

/**
 * What everyone has to know before they agree. Researchers can't change it.
 * A new meaning needs a new INTERVIEW_CONSENT_VERSION.
 */
export function InterviewFacts({ minutes, language }: Pick<InterviewSummary, 'minutes' | 'language'>) {
  const t = useTranslations('interview.start')
  const isInPageLanguage = useLocale().split('-')[0] === language

  const facts = [
    { icon: MessagesSquare, text: t('interviewer') },
    { icon: Clock, text: t('duration', { minutes }) },
    ...(isInPageLanguage ? [] : [{ icon: Languages, text: t(language === 'hi' ? 'inHindi' : 'inEnglish') }]),
    { icon: Users, text: t('saved') },
    { icon: CloudCog, text: t('processed') },
    { icon: DoorOpen, text: t('choice') },
  ]

  return (
    <section>
      <h2 className="mb-3 font-semibold" style={{ color: 'var(--style-text-primary, var(--foreground))' }}>
        {t('heading')}
      </h2>
      <ul role="list" className="space-y-2.5">
        {facts.map(({ icon: Icon, text }) => (
          <li key={text} className="flex gap-3 leading-relaxed" style={{ color: 'var(--style-text-secondary, var(--muted-foreground))' }}>
            <Icon aria-hidden className="mt-1 size-4.5 shrink-0" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  )
}
