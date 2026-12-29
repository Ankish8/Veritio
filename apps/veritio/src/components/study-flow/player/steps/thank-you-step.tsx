'use client'

import { useEffect, useCallback, useState } from 'react'
import { CheckCircle, Gift } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ErrorScreenBase, SubmittingScreenBase } from '@/components/players/shared/screen-layout'
import { useFlowSettings } from '@/stores/study-flow-player'
import { KeyboardShortcutHint } from '@/components/ui/keyboard-shortcut-hint'
import { useGlobalKeyboardShortcuts } from '../use-global-keyboard-shortcuts'
import { useRedirectCountdown } from '../use-redirect-countdown'
import { FadeIn } from '../css-animations'
import { StepLayout, BrandedButton } from '../step-layout'
import { RichContent } from '../rich-content'
import { useIncentiveConfig } from '../incentive-context'
import { replaceIncentivePlaceholder, shouldShowIncentive } from '@/lib/utils/format-incentive'

interface ThankYouStepProps {
  /** Resolves to false when the answers could not be saved. */
  onComplete: () => Promise<boolean>
}

/** This page comes after a pause, and screen readers would stay silent. */
const focusTitle = (title: HTMLElement | null) => title?.focus({ preventScroll: true })

export function ThankYouStep({ onComplete }: ThankYouStepProps) {
  const t = useTranslations()
  const flowSettings = useFlowSettings()
  const incentiveConfig = useIncentiveConfig()
  const { title, message, redirectDelay, showIncentive, incentiveMessage } = flowSettings.thankYou

  // Show incentive confirmation if:
  // 1. Toggle is enabled in flow settings (builder)
  // 2. Participant came from widget (incentives are widget-exclusive)
  // 3. Incentive is actually configured with valid amount
  const displayIncentive = showIncentive && shouldShowIncentive(incentiveConfig)
  // Use default message if not set (for studies created before this feature)
  const rawIncentiveMessage = incentiveMessage || 'Your {incentive} will be sent to you soon'
  const formattedIncentiveMessage = displayIncentive
    ? replaceIncentivePlaceholder(rawIncentiveMessage, incentiveConfig)
    : null

  const [completionFired, setCompletionFired] = useState(false)
  // Null while the answers are being saved
  const [isSaved, setIsSaved] = useState<boolean | null>(null)
  // `redirectUrl` here is the normalized target — null when the configured value
  // isn't a usable external URL, so the Continue button stays hidden instead of
  // navigating somewhere broken.
  const { countdown, handleRedirect, redirectUrl } = useRedirectCountdown({
    redirectUrl: isSaved ? flowSettings.thankYou.redirectUrl : undefined,
    redirectDelay,
  })

  const save = useCallback(async () => {
    setIsSaved(null)
    setIsSaved(await onComplete())
  }, [onComplete])

  // Fire completion when thank you step is reached
  // Small delay to ensure session is ready
  useEffect(() => {
    if (!completionFired) {
      const timer = setTimeout(() => {
        setCompletionFired(true)
        void save()
      }, 100) // Small delay to let session state settle
      return () => clearTimeout(timer)
    }
  }, [completionFired, save])

  useEffect(() => {
    if (isSaved !== false) return
    window.addEventListener('online', save)
    return () => window.removeEventListener('online', save)
  }, [isSaved, save])

  // Keyboard shortcut: Enter to continue (only when button is visible)
  useGlobalKeyboardShortcuts({
    onEnter: handleRedirect,
    enabled: !!redirectUrl, // Only enable when Continue button is shown
  })

  if (isSaved === false) {
    return (
      <div role="alert" className="flex-1 flex flex-col">
        <ErrorScreenBase message={t('interview.cannotStart.connection')} onRetry={() => void save()} />
      </div>
    )
  }

  if (isSaved === null) {
    // Usually over before anyone can see it
    return (
      <FadeIn delay={0.6} direction="none" className="flex-1 flex flex-col">
        <SubmittingScreenBase />
      </FadeIn>
    )
  }

  return (
    <StepLayout
      centered
      actions={
        redirectUrl ? (
          <div className="flex justify-center">
            <BrandedButton onClick={handleRedirect}>
              {countdown > 0 ? t('thankYou.continueNow') : t('common.continue')}
              <KeyboardShortcutHint shortcut="enter" variant="dark" />
            </BrandedButton>
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col items-center">
        <div className="mb-6">
          <CheckCircle className="h-16 w-16 text-green-500" />
        </div>
        <h1 ref={focusTitle} tabIndex={-1} className="text-3xl font-bold mb-4" style={{ color: 'var(--style-text-primary)' }}>{title}</h1>
        <RichContent html={message} className="text-center" />

        {/* Incentive Confirmation */}
        {displayIncentive && formattedIncentiveMessage && (
          <div
            className="mt-6 rounded-lg px-4 py-3 flex items-center justify-center gap-3"
            style={{
              backgroundColor: 'rgba(34, 197, 94, 0.08)',
              border: '1px solid rgba(22, 163, 74, 0.2)',
            }}
          >
            <Gift
              className="h-5 w-5 flex-shrink-0"
              style={{ color: 'rgb(22, 163, 74)' }}
            />
            <p
              className="text-sm font-medium"
              style={{ color: 'var(--style-text-primary)' }}
            >
              {formattedIncentiveMessage}
            </p>
          </div>
        )}

        {/* Every guard has to be a boolean: `redirectDelay && …` renders a bare
            "0" on the thank-you screen when the delay is set to 0. */}
        {Boolean(redirectUrl) && (redirectDelay ?? 0) > 0 && countdown > 0 && (
          <p className="text-sm text-muted-foreground mt-6">
            {t('thankYou.redirecting', { seconds: countdown })}
          </p>
        )}
      </div>
    </StepLayout>
  )
}
