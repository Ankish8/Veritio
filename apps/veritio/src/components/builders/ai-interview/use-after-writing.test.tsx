import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { create } from 'zustand'
import { renderHook } from '@/test/render-hook'
import { useAfterWriting } from './use-after-writing'

const useValue = create(() => ({ value: false }))
const change = (value: boolean) => act(() => useValue.setState({ value }))
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('useAfterWriting', () => {
  let hook: ReturnType<typeof renderHook<boolean>>
  const field = document.createElement('textarea')
  const otherField = document.createElement('input')

  beforeEach(() => {
    vi.useFakeTimers()
    document.body.append(field, otherField)
    useValue.setState({ value: false })
    hook = renderHook(() => useAfterWriting(useValue(({ value }) => value)))
  })

  afterEach(() => {
    hook.unmount()
    document.body.replaceChildren()
    vi.useRealTimers()
  })

  it('follows after a moment when nobody is writing', () => {
    change(true)
    expect(hook.result.current).toBe(false)
    wait(500)
    expect(hook.result.current).toBe(true)
  })

  it('waits until people have left the field', () => {
    field.focus()
    change(true)
    wait(10_000)
    expect(hook.result.current).toBe(false)

    field.blur()
    wait(500)
    expect(hook.result.current).toBe(true)
  })

  it('keeps waiting when they go on in another field', () => {
    field.focus()
    change(true)
    otherField.focus()
    wait(10_000)
    expect(hook.result.current).toBe(false)
  })

  it('ignores what was already put right in the field', () => {
    field.focus()
    change(true)
    change(false)
    field.blur()
    wait(500)
    expect(hook.result.current).toBe(false)
  })
})
