'use client'

import { useLayoutEffect, useRef } from 'react'

interface Cursor {
  field: HTMLTextAreaElement
  text: string
  start: number
  end: number
}

/** Where a position in the old text is in the new one. */
export function movedPosition(position: number, before: string, after: string): number {
  const shortest = Math.min(before.length, after.length)
  let same = 0
  while (same < shortest && before[same] === after[same]) same++
  if (position <= same) return position

  let sameAtEnd = 0
  while (sameAtEnd < shortest - same && before.at(-1 - sameAtEnd) === after.at(-1 - sameAtEnd)) sameAtEnd++
  return after.length - Math.min(sameAtEnd, before.length - position)
}

/**
 * When a teammate changes a text, the browser moves the cursor of whoever is
 * writing in it to the end. This keeps it where it was. Call the returned
 * function whenever the text or the cursor changes in this browser.
 */
export function useSteadyCursor(value: string): (field: HTMLTextAreaElement) => void {
  const cursor = useRef<Cursor | null>(null)

  const remember = (field: HTMLTextAreaElement) => {
    cursor.current = { field, text: field.value, start: field.selectionStart, end: field.selectionEnd }
  }

  useLayoutEffect(() => {
    if (!cursor.current) return
    const { field, text, start, end } = cursor.current
    if (text === value || document.activeElement !== field) return
    field.setSelectionRange(movedPosition(start, text, value), movedPosition(end, text, value))
    remember(field)
  }, [value])

  return remember
}
