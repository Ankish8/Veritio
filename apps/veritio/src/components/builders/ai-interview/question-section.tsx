'use client'

import { useCallback, useRef } from 'react'
import { Play, Plus, Sparkles } from 'lucide-react'
import type { DraftQuestion } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/sonner'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { cn } from '@/lib/utils'
import { useAiInterviewActions, useAiInterviewBuilderStore, useAiInterviewGuide } from '@/stores/study-builder'
import { InterviewTime } from './interview-time'
import { NoQuestions, SUGGEST_ID } from './no-questions'
import { questionCardId } from './question-card'
import { QuestionList } from './question-list'
import { isBlank } from './question-text'
import { SuggestionsDialog } from './suggestions-dialog'
import { UNDO_ID, UndoRow } from './undo-row'
import { useFocusAfterRender } from './use-focus-after-render'
import { useJumpTarget } from './use-jump-target'
import { useQuestionEditing } from './use-question-editing'
import { useQuestionSuggestions } from './use-question-suggestions'

interface QuestionSectionProps {
  studyId: string
  isReadOnly?: boolean
  /** Without an AI model, the interviewer can neither follow up nor suggest questions. */
  hasModel: boolean
  onGoalNeeded: () => void
}

const tryItYourself = () =>
  window.dispatchEvent(new CustomEvent('builder:preview-from', { detail: { kind: 'section', id: 'activity' } }))

export function QuestionSection({ studyId, isReadOnly, hasModel, onGoalNeeded }: QuestionSectionProps) {
  const guide = useAiInterviewGuide()
  const { updateGuide } = useAiInterviewActions()
  const editing = useQuestionEditing()
  const { isOpen, suggestions, request, close } = useQuestionSuggestions(studyId)
  const { ref, highlightClassName } = useJumpTarget('no_questions')
  const focusAfterDialog = useRef(SUGGEST_ID)
  const focusAfterRender = useFocusAfterRender()

  const { questions } = guide
  const { openIds, undo } = editing
  const isGoalReady = guide.goal.trim().length >= GUIDE_LIMITS.goal.min
  const isFull = questions.length >= GUIDE_LIMITS.questions

  const isCardOpen = useCallback((id: string) => isReadOnly || openIds.has(id), [isReadOnly, openIds])

  const suggest = () => (isGoalReady ? request(guide) : onGoalNeeded())

  const handleAdd = (picked: DraftQuestion[]) => {
    editing.addSuggested(picked)
    focusAfterDialog.current = questionCardId(picked[0].id)
    close()
    toast.success(picked.length === 1 ? 'Question added' : `${picked.length} questions added`)
  }

  const handleReplace = (picked: DraftQuestion[]) => {
    editing.replaceWithSuggested(picked)
    focusAfterDialog.current = UNDO_ID
    close()
  }

  const handleDialogClosed = () => {
    const target = document.getElementById(focusAfterDialog.current)
    focusAfterDialog.current = SUGGEST_ID
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  }

  /** The focus goes to the question that is now where the notice was. One that comes back takes it by itself. */
  const closeNotice = (index: number, act: () => void) => {
    focusAfterRender(() => {
      if (document.activeElement !== document.body) return null
      const { questions: now } = useAiInterviewBuilderStore.getState().guide
      const next = now[Math.min(index, now.length - 1)]
      return document.getElementById(next ? questionCardId(next.id) : SUGGEST_ID)
    })
    act()
  }

  const undoRow = undo && (
    <UndoRow
      key={undo.key}
      message={undo.message}
      onUndo={() => closeNotice(undo.index, editing.runUndo)}
      onDismiss={() => closeNotice(undo.index, editing.dismissUndo)}
    />
  )

  return (
    <section aria-labelledby="interview-questions-title">
      <fieldset role="presentation" disabled={isReadOnly} className="min-w-0 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 id="interview-questions-title" className="text-lg font-semibold">
              Questions
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasModel
                ? 'Asked word for word, in this order. The AI interviewer follows up when an answer is thin.'
                : "Asked word for word, in this order. There is no AI model set up on this server, so the interviewer can't follow up or suggest questions."}
            </p>
          </div>
          {questions.length > 0 && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button variant="outline" size="sm" className="focus-visible:border-foreground" onClick={tryItYourself}>
                <Play />
                Try it yourself
              </Button>
              {hasModel && (
                <Button
                  id={SUGGEST_ID}
                  variant="outline"
                  size="sm"
                  className="focus-visible:border-foreground"
                  onClick={suggest}
                >
                  <Sparkles />
                  Suggest questions
                </Button>
              )}
            </div>
          )}
        </div>

        {questions.length === 0 ? (
          <div ref={ref} className={cn('space-y-3 rounded-lg', highlightClassName)}>
            {undoRow}
            <NoQuestions hasModel={hasModel} isGoalReady={isGoalReady} onSuggest={suggest} onWrite={editing.add} />
          </div>
        ) : (
          <>
            <InterviewTime guide={guide} onChangeMinutes={(minutes) => updateGuide({ minutes })} />
            <QuestionList
              studyId={studyId}
              questions={questions}
              isOpen={isCardOpen}
              newId={editing.newId}
              notice={undo && { index: undo.index, content: undoRow }}
              onOpenChange={editing.setOpen}
              onMove={editing.move}
              onDuplicate={editing.duplicate}
              onRemove={editing.remove}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                disabled={isFull}
                className="border border-transparent focus-visible:border-foreground"
                onClick={editing.add}
              >
                <Plus className="mr-2" />
                Add question
              </Button>
              {isFull && (
                <p className="text-sm text-muted-foreground">A guide has room for {GUIDE_LIMITS.questions} questions.</p>
              )}
            </div>
          </>
        )}

        <SuggestionsDialog
          open={isOpen}
          suggestions={suggestions}
          existing={questions.filter((question) => !isBlank(question)).length}
          onRetry={() => request(guide)}
          onClose={close}
          onClosed={handleDialogClosed}
          onAdd={handleAdd}
          onReplace={handleReplace}
        />
      </fieldset>
    </section>
  )
}
