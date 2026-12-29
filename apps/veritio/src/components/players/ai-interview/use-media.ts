'use client'

import { useCallback, useSyncExternalStore } from 'react'

function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query]
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

const TOUCH = '(pointer: coarse)'

/** People type with their thumbs. A laptop with a touch screen does not count. */
export const useTouchKeyboard = () => useMedia(TOUCH)

/** On a phone this would open the keyboard before they have read anything. */
export function focusOnLaptops(element: HTMLElement | null) {
  if (!window.matchMedia(TOUCH).matches) element?.focus()
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')
