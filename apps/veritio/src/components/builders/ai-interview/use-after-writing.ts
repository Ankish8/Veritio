'use client'

import { useEffect, useState } from 'react'

/** Long enough for a click to finish that also left the field */
const PAUSE_MS = 500

const isWriting = () => document.activeElement?.matches('input, textarea') ?? false

/**
 * Follows the value only while nobody is writing. For lines above a text field: the field moves when they come or go,
 * and Safari doesn't scroll to make up for it.
 */
export function useAfterWriting(value: boolean): boolean {
  const [settled, setSettled] = useState(value)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const follow = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (!isWriting()) setSettled(value)
      }, PAUSE_MS)
    }
    follow()
    document.addEventListener('focusout', follow)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('focusout', follow)
    }
  }, [value])

  return settled
}
