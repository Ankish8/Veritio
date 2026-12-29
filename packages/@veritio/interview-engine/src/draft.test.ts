import { describe, expect, it } from 'vitest'
import { emptyGuide, guideDraftSchema, guideProblems, readyGuide, type DraftQuestion, type GuideDraft } from './draft'

const question = (ask: string, extra: Partial<DraftQuestion> = {}): DraftQuestion => ({
  id: 'q1',
  ask,
  covers: [],
  required: true,
  probing: 'light',
  show: null,
  ...extra,
})
const draft = (extra: Partial<GuideDraft> = {}): GuideDraft => ({
  ...emptyGuide(),
  goal: 'Learn how people pay their bills',
  questions: [question('How do you pay your bills?')],
  ...extra,
})
const codes = (guide: GuideDraft) => guideProblems(guide).map(({ level, code }) => `${level}:${code}`)

describe('a guide in progress', () => {
  it('starts empty and can be saved half done', () => {
    expect(guideDraftSchema.parse(emptyGuide())).toEqual(emptyGuide())
    expect(guideDraftSchema.safeParse(draft({ goal: '', questions: [question('')] })).success).toBe(true)
  })

  it('says what is missing', () => {
    expect(codes(emptyGuide())).toEqual(['error:goal', 'error:no_questions'])
    expect(codes(draft({ goal: 'Bills' }))).toEqual(['error:goal'])
    expect(codes(draft({ questions: [question('   ')] }))).toEqual(['error:question'])
    expect(codes(draft({ questions: [question('Hm')] }))).toEqual(['error:question'])
  })

  it('checks what people get to see', () => {
    const withShow = (url: string, label: string) =>
      codes(draft({ questions: [question('What do you notice here?', { show: { kind: 'image', url, label } })] }))
    expect(withShow('example.com/a.png', 'The page')).toEqual(['error:show'])
    expect(withShow('https://', 'The page')).toEqual(['error:show'])
    expect(withShow('http://192.168.1.5:9000/a.png', 'The page')).toEqual([])
    expect(withShow('https://example.com/a.png', ' ')).toEqual(['error:show'])
    expect(withShow('https://example.com/a.png', 'The page')).toEqual([])
  })

  it('warns about wording and time without stopping the launch', () => {
    const wording = draft({ questions: [question("Don't you think paying is slow?"), question('What did you do, and why did you stop?', { id: 'q2' })] })
    expect(codes(wording)).toEqual(['warning:leading', 'warning:double'])
    expect(readyGuide(wording)).not.toBeNull()
    expect(codes(draft({ questions: [question('How often do you pay? And who else pays?')] }))).toEqual(['warning:double'])

    const long = draft({ minutes: 10, questions: Array.from({ length: 12 }, (_, i) => question('How do you pay your bills?', { id: `q${i}` })) })
    expect(codes(long)).toEqual(['warning:too_long'])
    expect(readyGuide(long)).not.toBeNull()
  })

  it('drops empty lines from the finished guide', () => {
    const guide = readyGuide(draft({ goal: '  Learn how people pay their bills ', questions: [question(' How do you pay? ', { covers: ['', ' The app ', ' '] })] }))
    expect(guide?.goal).toBe('Learn how people pay their bills')
    expect(guide?.questions[0]).toMatchObject({ ask: 'How do you pay?', covers: ['The app'] })
  })

  it('is ready exactly when there are no errors', () => {
    const guides = [
      emptyGuide(),
      draft(),
      draft({ goal: '         ' }),
      draft({ goal: '1234567890' }),
      draft({ questions: [question('ab')] }),
      draft({ questions: [question('abc')] }),
      draft({ questions: [question('Look at this', { show: { kind: 'link', url: 'https://a.b', label: 'x' } })] }),
      draft({ questions: [question('Look at this', { show: { kind: 'link', url: 'javascript:alert(1)', label: 'x' } })] }),
      draft({ questions: [question('Look at this', { show: { kind: 'link', url: 'https://', label: 'x' } })] }),
      draft({ questions: [question('Look at this', { show: { kind: 'link', url: 'https://exa mple.com', label: 'x' } })] }),
    ]
    for (const guide of guides) {
      const errors = guideProblems(guide).filter(({ level }) => level === 'error')
      expect(readyGuide(guide) === null, JSON.stringify({ guide, errors })).toBe(errors.length > 0)
    }
  })
})
