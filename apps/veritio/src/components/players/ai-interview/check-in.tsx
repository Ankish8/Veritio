'use client'

import { useTranslations } from 'next-intl'
import { BrandedButton } from '@/components/study-flow/player/step-layout'

interface CheckInProps {
  disabled: boolean
  onGoOn: () => void
  onStop: () => void
}

/** The interviewer asked whether to go on. Two clear ways to say it, next to writing it. Neither stands out, so nobody feels pushed. */
export function CheckIn({ disabled, onGoOn, onStop }: CheckInProps) {
  const t = useTranslations('interview')
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <BrandedButton size="default" variant="outline" disabled={disabled} onClick={onGoOn}>
        {t('goOn')}
      </BrandedButton>
      <BrandedButton size="default" variant="outline" disabled={disabled} onClick={onStop}>
        {t('stopHere')}
      </BrandedButton>
    </div>
  )
}
