'use client'

import { useEffect } from 'react'
import { useValidationHighlight } from '@/hooks/use-validation-highlight'

/** Where the launch dialog sends people. It comes into view, gets marked, and the focus goes to what they have to change. */
export function useJumpTarget(itemId: string) {
  const { ref, isHighlighted, highlightClassName } = useValidationHighlight(itemId)

  useEffect(() => {
    if (!isHighlighted) return
    const place = ref.current
    const field =
      place?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      place?.querySelector<HTMLElement>('textarea, input, button')
    field?.focus({ preventScroll: true })
  }, [isHighlighted, ref])

  return { ref, isHighlighted, highlightClassName }
}
