'use client'

import { useEffect, useRef, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { BrandedButton } from '@/components/study-flow/player/step-layout'
import { useGlobalKeyboardShortcuts } from '@/components/study-flow/player/use-global-keyboard-shortcuts'
import { KeyboardShortcutHint } from '@/components/ui/keyboard-shortcut-hint'

interface EndingProps {
  /** The interview ended with the help message. */
  isDistress: boolean
  /** There is a page with questions after the interview. */
  questionsFollow: boolean
  helpRef: RefObject<HTMLDivElement | null>
  /** What they were still typing. */
  unsent: string
  onContinue: () => void
}

/** Takes the place of the answer box. The last message stays until they leave it. */
export function Ending({ isDistress, questionsFollow, helpRef, unsent, onContinue }: EndingProps) {
  const t = useTranslations()
  const note = isDistress ? t('interview.staysOpen') : questionsFollow && t('interview.questionsFollow')
  const area = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Nobody should close the help message by accident, so the keyboard starts at the message.
    const target = isDistress ? helpRef.current : area.current?.querySelector('button')
    target?.focus()
  }, [isDistress, helpRef])

  useGlobalKeyboardShortcuts({ onEnter: onContinue, enabled: !isDistress })

  return (
    <div ref={area} className="space-y-4 p-1 sm:p-2">
      {unsent && (
        <div className="text-sm" style={{ color: 'var(--style-text-secondary)' }}>
          <p>{t('interview.overBeforeSent')}</p>
          <p dir="auto" className="mt-1 max-h-[20cqh] overflow-y-auto break-words whitespace-pre-wrap" style={{ color: 'var(--style-text-primary)' }}>
            {unsent}
          </p>
        </div>
      )}
      {note && (
        <p className="text-sm" style={{ color: 'var(--style-text-secondary)' }}>
          {note}
        </p>
      )}
      <div className="flex sm:justify-end">
        {isDistress ? (
          <BrandedButton variant="outline" onClick={onContinue}>
            {t('interview.leave')}
          </BrandedButton>
        ) : (
          <BrandedButton onClick={onContinue}>
            {t('common.continue')}
            <KeyboardShortcutHint shortcut="enter" variant="dark" />
          </BrandedButton>
        )}
      </div>
    </div>
  )
}
