'use client'

import { AlertCircle } from 'lucide-react'
import type { DraftQuestion } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { SuggestionPicker } from './suggestion-picker'
import { SUGGESTIONS_BODY } from './suggestions-body'
import type { Suggestions } from './use-question-suggestions'

interface SuggestionsDialogProps {
  open: boolean
  suggestions: Suggestions
  existing: number
  onRetry: () => void
  onClose: () => void
  /** Called once the dialog is gone, to move the focus */
  onClosed: () => void
  onAdd: (questions: DraftQuestion[]) => void
  onReplace: (questions: DraftQuestion[]) => void
}

const DESCRIPTIONS: Record<Suggestions['status'], string> = {
  waiting: 'The AI reads your goal and writes questions for it. This can take up to 25 seconds.',
  ready: 'Pick what you want to use. You can change every question afterwards.',
  failed: "Your guide hasn't changed.",
}

export function SuggestionsDialog({
  open,
  suggestions,
  existing,
  onRetry,
  onClose,
  onClosed,
  onAdd,
  onReplace,
}: SuggestionsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="md:max-w-2xl"
        // A click next to the dialog should not throw away what took a while to write
        onInteractOutside={(event) => suggestions.status === 'ready' && event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onClosed()
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-base">Suggested questions</DialogTitle>
          <DialogDescription aria-live="polite">{DESCRIPTIONS[suggestions.status]}</DialogDescription>
        </DialogHeader>
        {suggestions.status === 'waiting' && (
          <>
            <div className={SUGGESTIONS_BODY} aria-hidden>
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-16 w-full rounded-lg motion-reduce:animate-none" />
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" className="focus-visible:border-foreground" onClick={onClose}>
                Cancel
              </Button>
            </DialogFooter>
          </>
        )}
        {suggestions.status === 'ready' && (
          <SuggestionPicker
            suggestions={suggestions.questions}
            existing={existing}
            onAdd={onAdd}
            onReplace={onReplace}
            onRetry={onRetry}
          />
        )}
        {suggestions.status === 'failed' && (
          <>
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <AlertCircle className="h-6 w-6 text-muted-foreground" aria-hidden />
              <p role="alert" className="max-w-sm text-sm">
                {suggestions.message}
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" className="focus-visible:border-foreground" onClick={onClose}>
                Close
              </Button>
              <Button className="focus-visible:bg-foreground/75" onClick={onRetry}>
                Try again
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
