'use client'

import { MessagesSquare, Plus, Sparkles } from 'lucide-react'
import { EmptyStateCard } from '@/components/builders/shared/settings'
import { Button } from '@/components/ui/button'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'

/** The button that asks for suggestions, wherever it is right now */
export const SUGGEST_ID = 'interview-suggest'

interface NoQuestionsProps {
  hasModel: boolean
  isGoalReady: boolean
  onSuggest: () => void
  onWrite: () => void
}

export function NoQuestions({ hasModel, isGoalReady, onSuggest, onWrite }: NoQuestionsProps) {
  if (!hasModel) {
    return (
      <EmptyStateCard
        variant="inline"
        icon={MessagesSquare}
        title="No questions yet"
        description="Most interviews have 5 to 10 questions. Start with an easy one."
        action={{ label: 'Write the first question', icon: Plus, onClick: onWrite }}
      />
    )
  }

  return (
    <EmptyStateCard
      variant="inline"
      icon={MessagesSquare}
      title="No questions yet"
      description={
        isGoalReady
          ? 'AI can suggest questions for what you want to learn. You pick the ones you like and can change them.'
          : `First write what you want to learn, in at least ${GUIDE_LIMITS.goal.min} characters. Then AI can suggest questions for it.`
      }
      secondaryContent={
        <div className="flex flex-wrap justify-center gap-2">
          <Button id={SUGGEST_ID} className="focus-visible:bg-foreground/75" onClick={onSuggest}>
            <Sparkles className="mr-2" />
            Suggest questions
          </Button>
          <Button variant="outline" className="focus-visible:border-foreground" onClick={onWrite}>
            <Plus className="mr-2" />
            Write the first question
          </Button>
        </div>
      }
    />
  )
}
