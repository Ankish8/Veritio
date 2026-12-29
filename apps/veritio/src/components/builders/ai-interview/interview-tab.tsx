'use client'

import { useRef, useState } from 'react'
import { guideProblems, standardLines } from '@veritio/interview-engine'
import { InterviewTabSkeleton } from '@/components/builders/shared/tab-skeletons'
import { useYjsOptional } from '@/components/yjs'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { cn } from '@/lib/utils'
import { useAiInterviewActions, useAiInterviewBuilderStore, useAiInterviewGuide } from '@/stores/study-builder'
import { GuideTextField } from './guide-text-field'
import { LanguageAndLength } from './language-and-length'
import { LiveStudyHint } from './live-study-hint'
import { QuestionSection } from './question-section'
import { isOpenElsewhere } from './sync-guide'
import { useJumpTarget } from './use-jump-target'
import { useSavedGuide } from './use-saved-guide'

interface InterviewTabProps {
  studyId: string
  isReadOnly?: boolean
}

/** The server draws the page before the guide is in the store, and a finished guide must not look like an empty one. */
export function InterviewTab(props: InterviewTabProps) {
  const isLoaded = useAiInterviewBuilderStore(({ studyId }) => studyId === props.studyId)
  return isLoaded ? <GuideEditor {...props} /> : <InterviewTabSkeleton />
}

function GuideEditor({ studyId, isReadOnly }: InterviewTabProps) {
  const guide = useAiInterviewGuide()
  const { updateGuide } = useAiInterviewActions()
  const yjs = useYjsOptional()
  const { hasModel } = useSavedGuide(studyId, { isPaused: isOpenElsewhere(yjs?.awareness) })
  const { ref: goalSectionRef, isHighlighted, highlightClassName } = useJumpTarget('goal')
  const goalRef = useRef<HTMLTextAreaElement>(null)
  const [isGoalNeeded, setIsGoalNeeded] = useState(false)

  const standard = standardLines(guide.language)

  const handleGoalNeeded = () => {
    setIsGoalNeeded(true)
    goalRef.current?.focus()
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
      <LiveStudyHint />
      <div className="space-y-8">
        <div className="flow-root">
          <div ref={goalSectionRef} className={cn('-m-3 rounded-lg p-3', highlightClassName)}>
            <GuideTextField
              ref={goalRef}
              id="interview-goal"
              label={
                <span className="text-base font-semibold">
                  What do you want to learn?
                  <span className="ml-1 text-destructive" aria-hidden>
                    *
                  </span>
                </span>
              }
              value={guide.goal}
              onChange={(goal) => updateGuide({ goal })}
              maxLength={GUIDE_LIMITS.goal.max}
              hint="Only your team and the AI interviewer see this. The interviewer uses it to decide when to follow up."
              placeholder="For example: Find out how people with a small shop keep track of who owes them money, and what goes wrong."
              problems={guideProblems(guide).filter(({ code }) => code === 'goal')}
              isRevealed={isHighlighted || isGoalNeeded}
              refineContext="Goal of a research interview: what the researcher wants to learn"
              rows={3}
              required
              disabled={isReadOnly}
            />
          </div>
        </div>

        <LanguageAndLength isReadOnly={isReadOnly} />

        <QuestionSection studyId={studyId} isReadOnly={isReadOnly} hasModel={hasModel} onGoalNeeded={handleGoalNeeded} />

        <section aria-labelledby="interview-words-title" className="space-y-6">
          <div>
            <h2 id="interview-words-title" className="text-lg font-semibold">
              Welcome and help
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The AI interviewer has good standard words for both. Add your own only if you want to.
            </p>
          </div>
          <GuideTextField
            id="interview-welcome"
            label="Add to the welcome"
            value={guide.welcome}
            onChange={(welcome) => updateGuide({ welcome })}
            maxLength={GUIDE_LIMITS.welcome}
            hint={`Said after this: "${standard.welcome}"`}
            placeholder="For example: Today I'd like to talk about how you pay your bills."
            disabled={isReadOnly}
          />
          <GuideTextField
            id="interview-help"
            label="Help message for someone in danger"
            value={guide.helpMessage}
            onChange={(helpMessage) => updateGuide({ helpMessage })}
            maxLength={GUIDE_LIMITS.helpMessage}
            hint="Shown when someone says that they or others are in danger. If you write your own, name a number people can call."
            placeholder={standard.help}
            disabled={isReadOnly}
          />
        </section>
      </div>
    </div>
  )
}
