'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useTheme } from '@/components/study-flow/player/theme-provider'
import { cn } from '@/lib/utils'

interface AskFirstProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  title: string
  message: string
  confirm: string
  cancel: string
  onConfirm: () => void
  /** Sets the focus, because it was in the dialog. */
  onClosed: () => void
}

export function AskFirst({ isOpen, onOpenChange, title, message, confirm, cancel, onConfirm, onClosed }: AskFirstProps) {
  const { resolvedTheme } = useTheme()

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      {/* Dialogs are placed outside the part of the page that is dark. */}
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onClosed()
        }}
        className={cn('w-[calc(100%-2rem)] text-foreground data-[size=default]:sm:max-w-md', resolvedTheme === 'dark' && 'dark')}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base">{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel showKeyboardHint={false} className="focus-visible:border-foreground">
            {cancel}
          </AlertDialogCancel>
          <AlertDialogAction showKeyboardHint={false} onClick={onConfirm} className="focus-visible:bg-foreground/75">
            {confirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
