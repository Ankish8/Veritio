import { describe, expect, it } from 'vitest'
import { startInterview, type InterviewGuide, type InterviewState, type Turn } from '@veritio/interview-engine'
import { viewOf, viewOnReturn } from './view'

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

describe('what someone sees who opens an interview again', () => {
  const { state, turns } = startInterview(guide, 'text', 1_000)
  const say = (kind: Turn['kind'], text: string, role: Turn['role'] = 'interviewer'): Turn => ({ role, kind, text, questionId: null, atMs: 0 })
  const answer = say('answer', 'I cancelled because I lost my job', 'participant')
  const seenAgain = (later: Turn[], changes: Partial<InterviewState> = {}) =>
    viewOnReturn(viewOf({ id: 'i1', guide, state: { ...state, ...changes } }, [...turns, ...later])).turns.map(({ position, text }) => [position, text])
  const over = { status: 'ended', currentId: null } as const

  it('has everything as long as it is not over', () => {
    expect(seenAgain([answer, say('bridge', 'Okay.')])).toHaveLength(turns.length + 2)
  })

  it('has only the goodbye once it is over', () => {
    const recap = say('recap', 'You said you lost your job. Is that right?')
    expect(seenAgain([answer, recap, say('answer', 'Yes', 'participant'), say('bridge', 'Got it.'), say('goodbye', 'Thank you.')], over)).toEqual([[turns.length + 4, 'Thank you.']])
  })

  it('still has where to find help', () => {
    expect(seenAgain([answer, say('help', 'Call 112.')], { ...over, endReason: 'distress' })).toEqual([[turns.length + 1, 'Call 112.']])
    expect(seenAgain([answer, say('check_in', 'Call 112. Go on?'), say('answer', 'No', 'participant'), say('goodbye', 'Bye.')], over).map(([, text]) => text)).toEqual(['Call 112. Go on?', 'Bye.'])
  })
})
