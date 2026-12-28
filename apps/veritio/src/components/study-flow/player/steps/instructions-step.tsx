'use client'

import { useTranslations } from 'next-intl'
import { InterviewFacts } from '@/components/players/ai-interview/interview-facts'
import type { InterviewSummary } from '@/lib/ai-interview/types'
import { ButtonBounce } from '../css-animations'
import { useFlowSettings, usePlayerActions } from '@/stores/study-flow-player'
import { KeyboardShortcutHint } from '@/components/ui/keyboard-shortcut-hint'
import { useGlobalKeyboardShortcuts } from '../use-global-keyboard-shortcuts'
import { useStepTransition } from '../use-step-transition'
import { StepLayout, BrandedButton } from '../step-layout'
import { RichContent } from '../rich-content'

interface InstructionsStepProps {
  studyType: 'card_sort' | 'tree_test' | 'survey' | 'prototype_test' | 'first_click' | 'first_impression' | 'live_website_test' | 'ai_interview'
  hasPracticeRound?: boolean
  interview?: InterviewSummary
}

export function InstructionsStep({ studyType, hasPracticeRound = false, interview }: InstructionsStepProps) {
  const t = useTranslations('interview')
  const flowSettings = useFlowSettings()
  const { nextStep, previousStep } = usePlayerActions()
  const { title, part1, part2 } = flowSettings.activityInstructions

  // Show practice notice for first impression studies with practice round
  const showPracticeNotice = studyType === 'first_impression' && hasPracticeRound

  const { isTransitioning, isAnimating, triggerTransition } = useStepTransition({
    onTransitionEnd: nextStep,
  })

  const handleStart = () => {
    if (!isAnimating) triggerTransition()
  }

  useGlobalKeyboardShortcuts({
    onEnter: handleStart,
    onEscape: previousStep,
  })

  const activityNames: Record<string, string> = {
    card_sort: 'Card Sorting',
    tree_test: 'Tree Testing',
    prototype_test: 'Prototype Testing',
    first_click: 'First Click Test',
    first_impression: 'First Impression Test',
    live_website_test: 'Live Website Test',
    survey: 'Survey',
  }
  const activityName = activityNames[studyType] || 'Survey'

  // Button text changes if starting with a practice round, and for an interview it is their consent
  const startText = showPracticeNotice ? 'Start Practice Round' : `Start ${activityName}`
  const buttonText = interview ? t('start.agree') : startText
  const fallbackTitle = interview ? t('title') : `${activityName} Instructions`

  return (
    <StepLayout
      title={title || fallbackTitle}
      showBackButton
      onBack={previousStep}
      actions={
        <div className="flex sm:justify-end">
          <ButtonBounce isActive={isTransitioning}>
            <BrandedButton onClick={handleStart} className="h-auto min-h-12 whitespace-normal py-3">
              {buttonText}
              <KeyboardShortcutHint shortcut="enter" variant="dark" />
            </BrandedButton>
          </ButtonBounce>
        </div>
      }
    >
      <div className="space-y-6">
        <RichContent html={part1} />

        {/* Card sort interaction hint — device-specific */}
        {studyType === 'card_sort' && (
          <div
            className="rounded-lg p-4"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--brand, #3b82f6) 8%, transparent)',
              border: '1px solid color-mix(in srgb, var(--brand, #3b82f6) 20%, transparent)',
            }}
          >
            <p className="text-sm" style={{ color: 'var(--style-text-secondary)' }}>
              <span className="hidden md:inline">
                <strong style={{ color: 'var(--style-text-primary)' }}>Tip:</strong> Drag and drop cards into categories to sort them.
              </span>
              <span className="md:hidden inline">
                <strong style={{ color: 'var(--style-text-primary)' }}>Tip:</strong> Tap a card to select it, then choose a category to sort it into.
              </span>
            </p>
          </div>
        )}

        {part2 && (
          <div className="pt-6" style={{ borderTop: '1px solid var(--style-border-muted)' }}>
            <RichContent html={part2} />
          </div>
        )}

        {interview && (
          <div className="pt-6" style={{ borderTop: '1px solid var(--style-border-muted)' }}>
            <InterviewFacts minutes={interview.minutes} language={interview.language} />
          </div>
        )}

        {/* Practice round notice for first impression studies */}
        {showPracticeNotice && (
          <div
            className="rounded-lg p-4 mt-6"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--brand, #3b82f6) 10%, transparent)',
              border: '1px solid color-mix(in srgb, var(--brand, #3b82f6) 30%, transparent)',
            }}
          >
            <p
              className="font-medium mb-1"
              style={{ color: 'var(--style-text-primary)' }}
            >
              Practice First
            </p>
            <p
              className="text-sm"
              style={{ color: 'var(--style-text-secondary)' }}
            >
              The first design is a practice round to help you get comfortable with the task.
              Your practice responses won't be included in the final results.
            </p>
          </div>
        )}
      </div>
    </StepLayout>
  )
}
