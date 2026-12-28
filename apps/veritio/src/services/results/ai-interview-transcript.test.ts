import { describe, expect, it } from 'vitest'
import { advance, startInterview, type InterviewEvent, type InterviewGuide } from '@veritio/interview-engine'
import { toInterviewResult, type InterviewResult } from './ai-interview'
import { clock, questionsNotAsked, transcriptParts, transcriptText } from './ai-interview-transcript'

const question = (id: string, ask: string) => ({ id, ask, covers: [], required: true, probing: 'none' as const, show: null })
const guide: InterviewGuide = {
  version: 1, goal: 'Find out how people pay bills', language: 'en', minutes: 20, welcome: '', helpMessage: '',
  questions: [question('q1', 'How do you pay your bills?'), question('q2', 'What happened the last time?'), question('q3', 'What would you change?')],
}

/** A real interview, without a model. */
async function interview(events: InterviewEvent[]): Promise<InterviewResult> {
  let { state, turns } = startInterview(guide, 'text', 0)
  for (const [i, event] of events.entries()) {
    const step = await advance({ guide, state, turns, event, now: (i + 1) * 30_000, complete: () => Promise.reject(new Error('no model')) })
    state = step.state
    turns = [...turns, ...step.turns]
  }
  return toInterviewResult({ id: 'i', participant_id: 'p', status: state.status, end_reason: state.endReason, guide, state, active_ms: state.activeMs, started_at: '', last_activity_at: '', ended_at: null }, turns)
}
const says = (text: string): InterviewEvent => ({ type: 'answer', text })

describe('the parts of a transcript', () => {
  it('are the welcome, one for each question, the closing question and the goodbye', async () => {
    const whole = await interview([says('With my phone'), { type: 'skip' }, says('One reminder for all of them'), says('No, that was it')])
    const parts = transcriptParts(whole)
    expect(parts.map(({ questionId, question }) => [questionId, question?.outcome ?? null])).toEqual([[null, null], ['q1', 'unread'], ['q2', 'declined'], ['q3', 'unread'], ['closing', null], [null, null]])
    expect(questionsNotAsked(whole)).toEqual([])
  })

  it('put the short words in between in front of what comes next', async () => {
    const whole = await interview([says('With my phone')])
    const [, first, second] = transcriptParts(whole)
    expect(first.lines.map(({ kind }) => kind)).toEqual(['question', 'answer'])
    expect(second.lines).toHaveLength(1)
    expect(second.lines[0].text).toMatch(/^\S.+ What happened the last time\?$/)
    expect(whole.turns[second.lines[0].position].text).toBe('What happened the last time?')
  })

  it('lose nothing that was said', async () => {
    const whole = await interview([says('With my phone'), { type: 'repeat' }, says('It went fine'), { type: 'end' }])
    const words = (texts: string[]) => texts.join(' ')
    expect(words(transcriptParts(whole).flatMap(({ lines }) => lines.map(({ text }) => text)))).toBe(words(whole.turns.map(({ text }) => text)))
  })

  it('name the questions that never came up', async () => {
    const left = await interview([says('With my phone'), { type: 'end' }])
    expect(questionsNotAsked(left).map(({ id }) => id)).toEqual(['q3'])
  })
})

describe('a transcript as text', () => {
  it('says who said what and when', async () => {
    const text = transcriptText(await interview([says('With my phone'), { type: 'end' }]), 'Ana Lima')
    expect(text).toContain('\n\nAna Lima (0:30)\nWith my phone\n\nAI interviewer (0:30)\n')
    expect(text.startsWith('AI interviewer (0:00)\n')).toBe(true)
  })

  it('writes times as minutes and seconds', () => {
    expect([0, 59_999, 754_000, 3_900_000].map(clock)).toEqual(['0:00', '0:59', '12:34', '65:00'])
  })
})
