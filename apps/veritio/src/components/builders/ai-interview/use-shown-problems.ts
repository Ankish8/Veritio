'use client'

import { useState } from 'react'
import type { GuideProblem } from '@veritio/interview-engine'
import { useDebounce } from '@/hooks/use-debounce'

const PAUSE_MS = 800

/**
 * Nobody wants to be corrected in the middle of a word. Advice waits for a
 * pause, and errors wait until people have left the field once.
 */
export function useShownProblems(problems: GuideProblem[], { isFilled, isRevealed }: { isFilled: boolean; isRevealed?: boolean }) {
  const [wasLeft, setWasLeft] = useState(isFilled)
  const key = problems.map(({ code }) => code).join()
  const settledKey = useDebounce(key, PAUSE_MS)

  const shown = problems.filter(({ level }) =>
    level === 'error' ? wasLeft || isRevealed : key === settledKey
  )
  return { shown, onBlur: () => setWasLeft(true) }
}
