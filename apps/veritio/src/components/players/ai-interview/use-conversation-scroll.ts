'use client'

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** So the pinned question never covers the first new line. */
const ROOM_FOR_QUESTION_PX = 80

interface InViewOptions {
  newest: number
  sending: boolean
  hasProblem: boolean
  scroll: 'instant' | 'smooth'
}

/** Follows the conversation, but never past the first line that is new. */
export function useNewLinesInView(
  area: RefObject<HTMLDivElement | null>,
  { newest, sending, hasProblem, scroll }: InViewOptions
) {
  const hasScrolled = useRef(false)

  useLayoutEffect(() => {
    const box = area.current
    if (!box) return
    const end = box.scrollHeight - box.clientHeight
    const firstNew = box.querySelector<HTMLElement>('[data-new]')
    const top = firstNew ? Math.min(end, firstNew.offsetTop - ROOM_FOR_QUESTION_PX) : end
    box.scrollTo({ top, behavior: hasScrolled.current ? scroll : 'instant' })
    hasScrolled.current = true
  }, [area, newest, sending, hasProblem, scroll])

  // The answer box grows while they type, and the keyboard takes away half of the screen.
  useEffect(() => {
    const box = area.current
    if (!box) return
    const isAtEnd = () => box.scrollHeight - box.clientHeight - box.scrollTop < 48
    let wasAtEnd = isAtEnd()
    const notice = () => {
      wasAtEnd = isAtEnd()
    }
    const observer = new ResizeObserver(() => {
      if (wasAtEnd) box.scrollTop = box.scrollHeight
    })
    box.addEventListener('scroll', notice, { passive: true })
    observer.observe(box)
    return () => {
      box.removeEventListener('scroll', notice)
      observer.disconnect()
    }
  }, [area])
}

/** Whether less than half of the element can be seen. It is looked up again when the key changes. */
export function useIsHidden(
  area: RefObject<HTMLElement | null>,
  element: RefObject<HTMLElement | null>,
  key: number | undefined
): boolean {
  const [isHidden, setIsHidden] = useState(false)

  useEffect(() => {
    if (!element.current) return
    const observer = new IntersectionObserver((changes) => setIsHidden(changes[changes.length - 1].intersectionRatio < 0.5), {
      root: area.current,
      threshold: 0.5,
    })
    observer.observe(element.current)
    return () => observer.disconnect()
  }, [area, element, key])

  return isHidden
}
