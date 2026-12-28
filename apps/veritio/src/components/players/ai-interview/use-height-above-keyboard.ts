'use client'

import { useEffect, useState } from 'react'

/** More than a browser toolbar that slides away. */
const SMALLEST_KEYBOARD_PX = 120

/** On phones the keyboard lies on top of the page. This is the height that stays visible, or null without a keyboard. */
export function useHeightAboveKeyboard(): number | null {
  const [height, setHeight] = useState<number | null>(null)

  useEffect(() => {
    const visible = window.visualViewport
    if (!visible) return
    const measure = () => {
      // Zooming in makes the visible part smaller too, so it is taken out of the sum.
      const covered = document.documentElement.clientHeight - visible.height * visible.scale
      const hasKeyboard = covered > SMALLEST_KEYBOARD_PX
      setHeight(hasKeyboard ? visible.height : null)
      if (hasKeyboard) window.scrollTo(0, 0)
    }
    measure()
    visible.addEventListener('resize', measure)
    return () => visible.removeEventListener('resize', measure)
  }, [])

  return height
}
