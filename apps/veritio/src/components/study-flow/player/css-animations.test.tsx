import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StepTransition } from './css-animations'

const TRANSITION_MS = 400

describe('StepTransition', () => {
  const page = document.body.appendChild(document.createElement('div'))
  let root: ReturnType<typeof createRoot>

  const show = async (step: string, content = <h1>{step}</h1>) => {
    await act(async () => root.render(<StepTransition stepKey={step}>{content}</StepTransition>))
    await act(async () => vi.advanceTimersByTime(TRANSITION_MS))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    root = createRoot(page)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('leaves the focus alone when the page opens', async () => {
    await show('welcome')
    expect(document.activeElement).toBe(document.body)
  })

  it('moves the focus to the title of the next step', async () => {
    await show('welcome')
    await show('instructions')
    expect(document.activeElement?.textContent).toBe('instructions')
  })

  it('does not take the focus away from a field', async () => {
    await show('welcome')
    await show(
      'questions',
      <>
        <h1>questions</h1>
        <input autoFocus />
      </>,
    )
    expect(document.activeElement?.tagName).toBe('INPUT')
  })
})
