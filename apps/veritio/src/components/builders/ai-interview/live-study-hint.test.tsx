import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { emptyGuide, guideProblems, type GuideDraft } from '@veritio/interview-engine'
import { useAiInterviewBuilderStore } from '@/stores/study-builder'
import { useStudyMetaStore } from '@/stores/study-meta-store'
import { LiveStudyHint } from './live-study-hint'

const question = { id: 'a', ask: 'Tell me about the last bill you paid.', covers: [], required: true, probing: 'light' as const, show: null }
const finished: GuideDraft = { ...emptyGuide(), goal: 'Find out how people pay their bills.', questions: [question] }
const withGap: GuideDraft = { ...finished, questions: [question, { ...question, id: 'b', ask: '' }] }
const withAdvice: GuideDraft = { ...finished, questions: [{ ...question, ask: "Don't you think that paying bills is annoying?" }] }

describe('LiveStudyHint', () => {
  let root: Root

  const shows = (status: 'draft' | 'active' | 'paused' | 'completed', guide: GuideDraft) => {
    useStudyMetaStore.setState(({ meta }) => ({ meta: { ...meta, status } }))
    useAiInterviewBuilderStore.getState().loadFromApi({ guide, studyId: 'study' })
    const container = document.createElement('div')
    root = createRoot(container)
    act(() => root.render(<LiveStudyHint />))
    return container.textContent
  }

  afterEach(() => act(() => root.unmount()))

  it('says that gaps hold back the changes to a live study', () => {
    expect(shows('active', withGap)).toContain('until the gaps below are filled')
  })

  it('says when changes reach people once there are none, also when there is advice', () => {
    expect(guideProblems(withAdvice).map(({ level }) => level)).toEqual(['warning'])
    for (const guide of [finished, withAdvice]) expect(shows('active', guide)).toContain('about a minute after the last edit')
  })

  it.each(['draft', 'paused', 'completed'] as const)('has nothing to say about a study that is %s', (status) => {
    expect(shows(status, withGap)).toBe('')
  })
})
