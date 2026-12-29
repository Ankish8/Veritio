import { describe, expect, it } from 'vitest'
import { interviewGuideSchema } from './guide'
import { estimateMinutes } from './time'

const guide = (over: object = {}) => ({
  version: 1,
  goal: 'Learn how people pick a school for their child',
  language: 'en',
  minutes: 20,
  questions: [{ id: 'a', ask: 'How did you start looking?' }],
  ...over,
})
const problems = (value: object) => interviewGuideSchema.safeParse(value).error?.issues.map(({ path }) => path.join('.')) ?? []

describe('interviewGuideSchema', () => {
  it('fills in careful defaults', () => {
    expect(interviewGuideSchema.parse(guide())).toMatchObject({
      welcome: '',
      helpMessage: '',
      questions: [{ covers: [], required: true, probing: 'light', show: null }],
    })
  })

  it.each([
    ['a length outside 10 to 45 minutes', { minutes: 60 }, 'minutes'],
    ['no questions', { questions: [] }, 'questions'],
    ['a language it cannot speak', { language: 'fr' }, 'language'],
    ['two questions with one id', { questions: [{ id: 'a', ask: 'First one?' }, { id: 'a', ask: 'Second one?' }] }, 'questions.1.id'],
    ['the id of the closing question', { questions: [{ id: 'closing', ask: 'Anything else?' }] }, 'questions.0.id'],
    ['an image that is not on the web', { questions: [{ id: 'a', ask: 'See this?', show: { kind: 'image', url: 'ftp://x.com/a.png', label: 'A' } }] }, 'questions.0.show.url'],
    ['a link that runs code', { questions: [{ id: 'a', ask: 'See this?', show: { kind: 'link', url: 'javascript:alert(1)', label: 'A' } }] }, 'questions.0.show.url'],
  ])('refuses %s', (_, over, path) => {
    expect(problems(guide(over))).toContain(path)
  })

  it('takes an image from self-hosted storage without https', () => {
    expect(problems(guide({ questions: [{ id: 'a', ask: 'See this?', show: { kind: 'image', url: 'http://localhost:54321/a.png', label: 'A' } }] }))).toEqual([])
  })
})

describe('estimateMinutes', () => {
  it('counts questions, answers, likely follow-ups and the goodbye', () => {
    const questions = (count: number, probing: string) => Array.from({ length: count }, (_, i) => ({ id: `q${i}`, ask: 'What happened the last time you did that?', probing }))
    const minutes = (count: number, probing: string) => estimateMinutes(interviewGuideSchema.parse(guide({ questions: questions(count, probing) })))
    expect(minutes(1, 'none')).toBe(2)
    expect(minutes(8, 'light')).toBe(12)
    expect(minutes(8, 'deep')).toBe(18)
  })
})
