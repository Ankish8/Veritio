import { describe, expect, it } from 'vitest'
import { startInterview, type InterviewGuide } from '@veritio/interview-engine'
import { viewOf } from './view'

const guide: InterviewGuide = {
  version: 1,
  goal: 'SECRET-GOAL find out why people cancel',
  language: 'en',
  minutes: 20,
  welcome: '',
  helpMessage: 'SECRET-HELP',
  questions: [
    { id: 'q1', ask: 'How do you pay your bills?', covers: ['SECRET-COVER'], required: true, probing: 'deep', show: { kind: 'image', url: 'https://example.com/a.png', label: 'The bill' } },
    { id: 'q2', ask: 'What happened last time?', covers: [], required: false, probing: 'none', show: null },
  ],
}

describe('what a participant gets to see', () => {
  const { state, turns } = startInterview(guide, 'text', 1_000)

  it('shows the current question and what to look at', () => {
    const view = viewOf({ id: 'i1', guide, state }, turns)
    expect(view.question).toEqual({ id: 'q1', number: 1, text: 'How do you pay your bills?', show: guide.questions[0].show })
    expect(view).toMatchObject({ status: 'active', totalQuestions: 2, progress: 0, checkingIn: false, minutes: 20, revision: state.revision })
  })

  it('never contains the goal, what a good answer covers, or how the interviewer decides', () => {
    const text = JSON.stringify(viewOf({ id: 'i1', guide, state }, turns))
    expect(text).not.toContain('SECRET')
    for (const secret of ['probing', 'required', 'covers', 'outcome', 'followUps']) expect(text).not.toContain(secret)
  })

  it('sends only the turns the browser does not have yet', () => {
    const all = viewOf({ id: 'i1', guide, state }, turns).turns
    expect(all.map(({ position }) => position)).toEqual(turns.map((_, index) => index))
    expect(viewOf({ id: 'i1', guide, state }, turns, 1).turns).toEqual(all.slice(1))
  })

  it('has no current question at the closing question', () => {
    const closing = { ...state, currentId: 'closing' }
    expect(viewOf({ id: 'i1', guide, state: closing }, turns).question).toBeNull()
  })
})
