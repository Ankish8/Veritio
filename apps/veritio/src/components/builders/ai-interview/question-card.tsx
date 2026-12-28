'use client'

import { memo, useEffect, useMemo, useRef } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertCircle } from 'lucide-react'
import { useCollaborativeField } from '@veritio/yjs'
import type { DraftQuestion, Probing } from '@veritio/interview-engine'
import { TaskCardShell } from '@/components/builders/shared/task-card-shell'
import { PresenceBadge, PresenceRing } from '@/components/yjs'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { cn } from '@/lib/utils'
import { useAiInterviewActions } from '@/stores/study-builder'
import { ChoiceField } from './choice-field'
import { CoversField } from './covers-field'
import { writtenIn } from './guide-language'
import { GuideTextField } from './guide-text-field'
import { QuestionBadges } from './question-badges'
import { questionProblems } from './question-text'
import { ShowField } from './show-field'
import { useJumpTarget } from './use-jump-target'

const FOLLOW_UPS: readonly { value: Probing; label: string; hint: string }[] = [
  { value: 'none', label: 'None', hint: 'Moves on after the first answer.' },
  { value: 'light', label: 'Light', hint: 'One follow-up when an answer is thin.' },
  { value: 'deep', label: 'Deep', hint: 'Up to 3 follow-ups to get to the reasons.' },
]

const IMPORTANCE = [
  { value: 'required', label: 'Must ask', hint: 'Always asked, even when time is short.' },
  { value: 'optional', label: 'Optional', hint: 'Dropped first when time is short.' },
] as const

export const questionCardId = (id: string) => `interview-question-card-${id}`

interface QuestionCardProps {
  studyId: string
  question: DraftQuestion
  number: number
  isOpen: boolean
  /** Just added: people want to write in it. */
  isNew: boolean
  onOpenChange: (id: string, isOpen: boolean) => void
  onDuplicate: (id: string) => void
  onRemove: (id: string) => void
}

export const QuestionCard = memo(function QuestionCard({
  studyId,
  question,
  number,
  isOpen,
  isNew,
  onOpenChange,
  onDuplicate,
  onRemove,
}: QuestionCardProps) {
  const { id, ask, covers, probing, required, show } = question
  const { updateQuestion } = useAiInterviewActions()

  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const { ref: wrongFieldRef, isHighlighted, highlightClassName } = useJumpTarget(id)
  const cardRef = useRef<HTMLDivElement>(null)
  const { hasPresence, primaryUser, users, wrapperProps } = useCollaborativeField({
    locationId: `${studyId}:interview-question:${id}`,
  })

  const problems = useMemo(() => questionProblems(question), [question])
  const showProblems = problems.filter(({ code }) => code === 'show')
  const askProblems = problems.filter(({ code }) => code !== 'show')
  const isOnlyShowWrong = showProblems.length > 0 && !askProblems.some(({ level }) => level === 'error')

  // The card that was open before only closes after this, and everything below it moves up.
  useEffect(() => {
    if (!isNew) return
    const frame = requestAnimationFrame(() => cardRef.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [isNew])

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('group/question', isDragging && 'relative z-10')}
      role="listitem"
      id={questionCardId(id)}
      tabIndex={-1}
    >
      <div ref={cardRef} className={cn('scroll-my-4 rounded-lg', highlightClassName)}>
        <TaskCardShell
          taskNumber={number}
          itemName="question"
          titlePreview={
            ask.trim() ? (
              <span lang={writtenIn(ask)}>{ask}</span>
            ) : (
              <span className="font-normal text-muted-foreground">New question</span>
            )
          }
          headerBadges={
            <>
              {!isOpen && problems.some(({ level }) => level === 'error') && (
                <span className="shrink-0 text-destructive" title="Something is missing">
                  <AlertCircle className="h-4 w-4" aria-hidden />
                  <span className="sr-only">Something is missing</span>
                </span>
              )}
              <QuestionBadges question={question} className="hidden sm:flex" />
            </>
          }
          className="group-focus-visible/question:border-foreground"
          isDragging={isDragging}
          // The ref brings the focus back to the handle after a move with the keyboard
          dragHandleProps={{ ...attributes, ...listeners, ref: setActivatorNodeRef }}
          expanded={isOpen || isHighlighted}
          onExpandedChange={(next) => onOpenChange(id, next)}
          onDuplicate={() => onDuplicate(id)}
          onDelete={() => onRemove(id)}
          containerProps={wrapperProps}
          overlay={
            hasPresence && primaryUser ? (
              <>
                <PresenceRing color={primaryUser.color} className="rounded-lg" />
                <PresenceBadge user={primaryUser} otherCount={users.length - 1} size="sm" />
              </>
            ) : null
          }
        >
          <div className="space-y-6" onFocus={() => onOpenChange(id, true)}>
            <div ref={isOnlyShowWrong ? undefined : wrongFieldRef}>
              <GuideTextField
                id={`interview-question-${id}`}
                label="Question"
                value={ask}
                onChange={(text) => updateQuestion(id, { ask: text })}
                maxLength={GUIDE_LIMITS.ask}
                hint="Ask about something they really did. Open questions get longer answers."
                placeholder="For example: Tell me about the last time you paid a bill on your phone."
                problems={askProblems}
                isRevealed={isHighlighted}
                refineContext="Question that an AI interviewer asks word for word in a research interview. Keep it one short, open, neutral question in the same language."
                autoFocus={isNew}
              />
            </div>
            <CoversField
              covers={covers}
              onChange={(next) => updateQuestion(id, { covers: next })}
              hasFollowUps={probing !== 'none'}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <ChoiceField
                label="Follow-ups"
                choices={FOLLOW_UPS}
                value={probing}
                onChange={(next) => updateQuestion(id, { probing: next })}
              />
              <ChoiceField
                label="Importance"
                choices={IMPORTANCE}
                value={required ? 'required' : 'optional'}
                onChange={(next) => updateQuestion(id, { required: next === 'required' })}
              />
            </div>
            <div ref={isOnlyShowWrong ? wrongFieldRef : undefined}>
              <ShowField
                studyId={studyId}
                show={show}
                onChange={(next) => updateQuestion(id, { show: next })}
                problems={showProblems}
                isRevealed={isHighlighted}
              />
            </div>
          </div>
        </TaskCardShell>
      </div>
    </div>
  )
})
