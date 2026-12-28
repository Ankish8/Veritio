import { useRef } from 'react'

interface AutoFocusHandlers {
  onOpenAutoFocus?: (event: Event) => void
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * Radix gives the focus back only to its own trigger, so closing a dialog that was opened by
 * state left keyboard users at the top of the page. With a mouse nothing changes: a focused
 * icon button would show its tooltip.
 */
export function useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus }: AutoFocusHandlers) {
  const opener = useRef<HTMLElement | null>(null)

  return {
    onOpenAutoFocus: (event: Event) => {
      const focused = document.activeElement
      opener.current = focused instanceof HTMLElement && focused.matches(':focus-visible') ? focused : null
      onOpenAutoFocus?.(event)
    },
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented || document.activeElement !== document.body || !opener.current?.isConnected) return
      event.preventDefault()
      opener.current.focus()
    },
  }
}
