'use client'

import { useId } from 'react'
import { Undo2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export const UNDO_ID = 'interview-undo'

interface UndoRowProps {
  message: string
  onUndo: () => void
  onDismiss: () => void
}

/** Takes the place of what was removed, so undoing is right where people are looking, with no hurry. */
export function UndoRow({ message, onUndo, onDismiss }: UndoRowProps) {
  const id = useId()

  return (
    <div className="flex items-center gap-1 rounded-lg border border-dashed py-1 pl-4 pr-2">
      <p id={id} className="min-w-0 flex-1 text-sm text-muted-foreground">
        {message}
      </p>
      <Button
        id={UNDO_ID}
        autoFocus
        variant="ghost"
        size="xs"
        className="focus-visible:bg-accent"
        onClick={onUndo}
        aria-describedby={id}
      >
        <Undo2 />
        Undo
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        className="text-muted-foreground focus-visible:bg-accent focus-visible:text-foreground"
        onClick={onDismiss}
        aria-label="Dismiss"
      >
        <X />
      </Button>
    </div>
  )
}
