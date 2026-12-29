'use client'

import { useLayoutEffect, useRef } from 'react'

type Find = () => HTMLElement | null | undefined

/** Call it right before a change that adds or removes a field. The focus moves together with the change, so no key press gets lost. */
export function useFocusAfterRender() {
  const findRef = useRef<Find | null>(null)

  useLayoutEffect(() => {
    const find = findRef.current
    findRef.current = null
    find?.()?.focus()
  })

  return (find: Find) => {
    findRef.current = find
  }
}
