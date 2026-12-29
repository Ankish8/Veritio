import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyGuide, type DraftQuestion } from '@veritio/interview-engine'
import { useAiInterviewBuilderStore } from '@/stores/study-builder'
import { renderHook } from '@/test/render-hook'
import { useQuestionEditing } from './use-question-editing'

const question = (id: string, ask = `Tell me about ${id}.`): DraftQuestion => ({
  id,
  ask,
  covers: [],
  required: true,
  probing: 'light',
  show: null,
})

const ids = () => useAiInterviewBuilderStore.getState().guide.questions.map(({ id }) => id)

describe('useQuestionEditing', () => {
  let hook: ReturnType<typeof renderHook<ReturnType<typeof useQuestionEditing>>>

  beforeEach(() => {
    useAiInterviewBuilderStore
      .getState()
      .loadFromApi({ studyId: 'study', guide: { ...emptyGuide(), questions: [question('a'), question('b'), question('c')] } })
    hook = renderHook(useQuestionEditing)
  })

  afterEach(() => hook.unmount())

  it('opens a new question and closes the others', () => {
    act(() => hook.result.current.setOpen('a', true))
    act(() => hook.result.current.add())
    const added = ids()[3]
    expect(hook.result.current.newId).toBe(added)
    expect([...hook.result.current.openIds]).toEqual([added])
  })

  it('opens a copy next to its original', () => {
    act(() => hook.result.current.setOpen('b', true))
    act(() => hook.result.current.duplicate('b'))
    const copy = ids()[2]
    expect(ids()).toEqual(['a', 'b', copy, 'c'])
    expect([...hook.result.current.openIds]).toEqual(['b', copy])
  })

  it('brings a removed question back to its place', () => {
    act(() => hook.result.current.remove('b'))
    expect(ids()).toEqual(['a', 'c'])
    expect(hook.result.current.undo).toMatchObject({ index: 1, message: 'Question 2 was removed.' })

    act(() => hook.result.current.runUndo())
    expect(ids()).toEqual(['a', 'b', 'c'])
    expect(hook.result.current.undo).toBeNull()
  })

  it('forgets what was removed once the list changes in another way', () => {
    act(() => hook.result.current.remove('b'))
    act(() => hook.result.current.move('c', 0))
    expect(hook.result.current.undo).toBeNull()
  })

  it('adds suggestions in place of questions nobody wrote anything in', () => {
    act(() => hook.result.current.add())
    act(() => hook.result.current.addSuggested([question('x'), question('y')]))
    expect(ids()).toEqual(['a', 'b', 'c', 'x', 'y'])
  })

  it('brings back everything that suggestions replaced', () => {
    act(() => hook.result.current.replaceWithSuggested([question('x')]))
    expect(ids()).toEqual(['x'])

    act(() => hook.result.current.runUndo())
    expect(ids()).toEqual(['a', 'b', 'c'])
  })
})
