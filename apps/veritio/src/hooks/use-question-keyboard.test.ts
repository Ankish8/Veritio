import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@/test/render-hook'
import { useQuestionKeyboard } from './use-question-keyboard'

const options = [
  { id: 'yes', label: 'Yes' },
  { id: 'no', label: 'No' },
]

describe('useQuestionKeyboard', () => {
  let hook: ReturnType<typeof renderHook>
  const onChange = vi.fn()
  const onNext = vi.fn()
  const onBack = vi.fn()

  const press = (key: string, where: Element = document.body) =>
    where.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

  beforeEach(() => {
    vi.clearAllMocks()
    hook = renderHook(() =>
      useQuestionKeyboard({ enabled: true, questionType: 'multiple_choice', options, value: undefined, onChange, onNext, onBack }),
    )
  })

  afterEach(() => {
    hook.unmount()
    document.body.replaceChildren()
  })

  it('answers, goes on and goes back', () => {
    press('b')
    press('Enter')
    press('Escape')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('goes on with Enter after ticking a box', () => {
    document.body.innerHTML = '<button role="checkbox"></button>'
    const box = document.querySelector('button')!
    box.addEventListener('keydown', (event) => event.preventDefault())
    press('Enter', box)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('leaves the keys to a dialog on top', () => {
    document.body.innerHTML = '<div role="dialog"><button>Save to this device</button></div>'
    const button = document.querySelector('button')!
    for (const key of ['b', 'Enter', 'Escape']) press(key, button)
    expect(onChange).not.toHaveBeenCalled()
    expect(onNext).not.toHaveBeenCalled()
    expect(onBack).not.toHaveBeenCalled()
  })

  it('does not go back when Escape has just closed a dialog', () => {
    const close = (event: Event) => event.preventDefault()
    document.addEventListener('keydown', close, { capture: true })
    press('Escape')
    document.removeEventListener('keydown', close, { capture: true })
    expect(onBack).not.toHaveBeenCalled()
  })
})
