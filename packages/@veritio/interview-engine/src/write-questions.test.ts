import { describe, expect, it } from 'vitest'
import { guideProblems, readyGuide } from './draft'
import { estimateMinutes } from './time'
import { newQuestionId, questionMessages, readQuestions } from './write-questions'

const EN = { language: 'en', minutes: 20 } as const
const reply = (questions: unknown[]) => JSON.stringify({ questions })
const ask = (text: string, extra: Record<string, unknown> = {}) => ({ ask: text, covers: ['When it was'], probing: 'light', required: true, ...extra })
const GOOD = ['How do bills fit into your month?', 'How did you pay the last one?', 'What happened after that?', 'What would you change about it?']

describe('what the AI model is asked to write', () => {
  it('gives the goal, the language and a number of questions that fits the time', () => {
    const [, { content }] = questionMessages({ goal: ' Why people pay late ', language: 'en', minutes: 20 })
    expect(content).toContain('Goal: Why people pay late\n')
    expect(content).toContain('Write 10 questions, 2 of them "deep"')
    expect(questionMessages({ goal: 'x', language: 'hi', minutes: 20 })[1].content).toContain('Devanagari')
  })

  it.each([
    [10, 5],
    [30, 15],
    [45, 15],
  ])('%i minutes: %i questions', (minutes, count) => {
    expect(questionMessages({ goal: 'x', language: 'en', minutes })[1].content).toContain(`Write ${count} questions`)
  })
})

describe('the questions it writes', () => {
  it('can be used as they are', () => {
    const questions = readQuestions(reply(GOOD.map((text) => ask(text))), EN)
    expect(questions.map((question) => question.ask)).toEqual(GOOD)
    const guide = { version: 1 as const, goal: 'Find out why people pay late', language: 'en' as const, minutes: 20, welcome: '', helpMessage: '', questions }
    expect(guideProblems(guide)).toEqual([])
    expect(readyGuide(guide)).not.toBeNull()
  })

  it('leaves out leading and double questions', () => {
    const questions = readQuestions(reply([...GOOD, 'Don’t you hate paying bills?', 'What did you use, and how did you pay?'].map((text) => ask(text))), EN)
    expect(questions.map((question) => question.ask)).toEqual(GOOD)
  })

  it('keeps them when too few would be left, so the researcher can improve them', () => {
    expect(readQuestions(reply(['Don’t you hate paying bills?', GOOD[0], GOOD[1]].map((text) => ask(text))), EN)).toHaveLength(3)
  })

  it('leaves out questions in the wrong language', () => {
    const mixed = ['How आपने वह बिल भरा?', 'पिछली बार आपने बिल कैसे भरा?', 'What happened after that?'].map((text) => ask(text))
    expect(readQuestions(reply(mixed), { ...EN, language: 'hi' }).map((question) => question.ask)).toEqual(['पिछली बार आपने बिल कैसे भरा?'])
    expect(readQuestions(reply(mixed), EN).map((question) => question.ask)).toEqual(['What happened after that?'])
  })

  it('drops optional questions first when time is short', () => {
    const many = Array.from({ length: 5 }, (_, i) => ask(`What did you do on day ${i} of the month?`, { probing: 'deep', required: i !== 1 }))
    const questions = readQuestions(reply(many), { ...EN, minutes: 10 })
    expect(estimateMinutes({ questions })).toBeLessThanOrEqual(10)
    expect(questions.map((question) => question.ask)).not.toContain('What did you do on day 1 of the month?')
    expect(questions[0].ask).toContain('day 0')
  })

  it('repairs what is missing or too long', () => {
    const [question] = readQuestions(reply([{ ask: ` ${GOOD[0]} `, covers: ['x'.repeat(300), '', 7, 'Who pays'], probing: 'very deep' }]), EN)
    expect(question).toMatchObject({ ask: GOOD[0], covers: ['x'.repeat(160), 'Who pays'], probing: 'light', required: true, show: null })
  })

  it.each(['', 'Sorry, I can’t help with that.', '{"questions":"none"}', reply([null, 5, { ask: 3 }, { ask: '  ' }])])('has nothing to offer for %j', (content) => {
    expect(readQuestions(content, EN)).toEqual([])
  })

  it('has short ids that differ', () => {
    const ids = Array.from({ length: 500 }, newQuestionId)
    expect(new Set(ids).size).toBe(500)
    expect(ids.every((id) => /^[a-z0-9]{8}$/.test(id))).toBe(true)
  })
})
