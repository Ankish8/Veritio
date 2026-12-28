import { beforeEach, describe, expect, it } from 'vitest'
import { emptyGuide, type DraftQuestion } from '@veritio/interview-engine'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { selectAiInterviewIsDirty, useAiInterviewBuilderStore } from './ai-interview-builder'

const STUDY_ID = '341e0b72-0278-4aa0-9939-3de1b56318fd'

const question = (id: string, changes: Partial<DraftQuestion> = {}): DraftQuestion => ({
  id,
  ask: `Question ${id}`,
  covers: ['Which app they use'],
  required: true,
  probing: 'light',
  show: null,
  ...changes,
})

const store = () => useAiInterviewBuilderStore.getState()
const isDirty = () => selectAiInterviewIsDirty(store())
const order = () => store().guide.questions.map(({ id }) => id).join(' ')

function load(...questions: DraftQuestion[]) {
  store().loadFromApi({ guide: { ...emptyGuide(), questions }, studyId: STUDY_ID })
}

const full = () => Array.from({ length: GUIDE_LIMITS.questions }, (_, index) => question(`q${index}`))

describe('AI interview builder store', () => {
  beforeEach(() => {
    localStorage.removeItem('ai-interview-builder')
    store().reset()
    store().setHydrated(true)
  })

  it('is clean after loading and dirty after the first change', () => {
    load(question('a'))
    expect(isDirty()).toBe(false)

    store().updateGuide({ goal: 'Find out how people pay their bills.' })
    expect(isDirty()).toBe(true)
    expect(store().guide.goal).toBe('Find out how people pay their bills.')
    expect(order()).toBe('a')
  })

  it('keeps an unsaved draft with its revisions for the next visit', () => {
    load(question('a'))
    store().updateQuestion('a', { ask: 'How do you pay your bills?' })

    const { state } = JSON.parse(localStorage.getItem('ai-interview-builder') ?? '{}')
    expect(state.studyId).toBe(STUDY_ID)
    expect(state.guide.questions[0].ask).toBe('How do you pay your bills?')
    expect(state._version).toBeGreaterThan(state._savedVersion)
  })

  it('adds an empty question at the end', () => {
    load(question('a'))
    const id = store().addQuestion()

    expect(order()).toBe(`a ${id}`)
    expect(store().guide.questions[1]).toMatchObject({ ask: '', required: true, probing: 'light', show: null })
  })

  it('duplicates a question right below the original, as an independent copy', () => {
    load(question('a'), question('b'))
    const id = store().duplicateQuestion('a')

    expect(order()).toBe(`a ${id} b`)
    expect(store().guide.questions[1]).toEqual({ ...question('a'), id })
    expect(store().guide.questions[1].covers).not.toBe(store().guide.questions[0].covers)
  })

  it.each([
    ['down', 'a', 2, 'b c a'],
    ['up', 'c', 0, 'c a b'],
    ['to the middle', 'a', 1, 'b a c'],
  ])('moves a question %s', (_name, id, toIndex, expected) => {
    load(question('a'), question('b'), question('c'))
    store().moveQuestion(id, toIndex)
    expect(order()).toBe(expected)
  })

  it('has nothing to save when nothing changed', () => {
    load(question('a'), question('b'))
    store().moveQuestion('a', 0)
    store().moveQuestion('gone', 1)
    store().updateQuestion('gone', { ask: 'Late' })
    store().removeQuestion('gone')
    expect(isDirty()).toBe(false)
  })

  it('puts a removed question back where it was, once', () => {
    load(question('a'), question('b'), question('c'))
    store().removeQuestion('b')
    expect(order()).toBe('a c')

    store().restoreQuestion(question('b'), 1)
    store().restoreQuestion(question('b'), 1)
    expect(order()).toBe('a b c')
  })

  it('puts a removed question at the end when the guide got shorter', () => {
    load(question('a'), question('b'), question('c'))
    store().removeQuestion('c')
    store().removeQuestion('a')
    store().restoreQuestion(question('c'), 2)
    expect(order()).toBe('b c')
  })

  it('stops at the most questions a guide can have', () => {
    load(...full())
    expect(store().addQuestion()).toBeNull()
    expect(store().duplicateQuestion('q0')).toBeNull()
    store().restoreQuestion(question('late'), 0)
    expect(isDirty()).toBe(false)

    store().replaceQuestions([question('first'), ...full()])
    expect(store().guide.questions).toHaveLength(GUIDE_LIMITS.questions)
    expect(store().guide.questions[0].id).toBe('first')
  })

  it('takes other questions instead', () => {
    load(question('a'), question('b'))
    store().replaceQuestions([question('b'), question('c')])
    expect(order()).toBe('b c')
    expect(isDirty()).toBe(true)
  })
})
