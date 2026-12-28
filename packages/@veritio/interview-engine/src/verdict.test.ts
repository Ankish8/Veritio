import { describe, expect, it } from 'vitest'
import { readNeedsHelp, readText, readVerdict, readWish } from './verdict'

const reply = (over: object = {}) =>
  JSON.stringify({ note: 'vague', status: 'partial', covered: [1], later: ['q3'], line: 'What happened?', ...over })

describe('readVerdict', () => {
  it('reads a complete reply and counts points from 0', () => {
    expect(readVerdict(reply(), 2, ['q2', 'q3'])).toEqual({
      status: 'partial',
      note: 'vague',
      covered: [0],
      later: ['q3'],
      line: 'What happened?',
      alsoAsked: null,
    })
  })

  it('finds the JSON inside a code block', () => {
    expect(readVerdict(`Here it is:\n\`\`\`json\n${reply()}\n\`\`\``, 2, [])?.status).toBe('partial')
  })

  it('ignores points and questions that do not exist', () => {
    const verdict = readVerdict(reply({ covered: [0, 1, '2', 3, 'x', null], later: ['q9', 'q3', 5] }), 2, ['q3'])
    expect(verdict).toMatchObject({ covered: [0, 1], later: ['q3'] })
  })

  it('survives missing and wrong fields', () => {
    expect(readVerdict('{"status":"complete","covered":"all","later":null,"line":7}', 2, ['q3'])).toEqual({
      status: 'complete',
      note: '',
      covered: [],
      later: [],
      line: '',
      alsoAsked: null,
    })
  })

  it('reads what they asked next to their answer, and only then', () => {
    const alsoAsked = (over: object) => readVerdict(reply(over), 2, [])?.alsoAsked
    expect(alsoAsked({ asked: 'question' })).toBe('question')
    expect(alsoAsked({ status: 'complete', asked: 'about_study' })).toBe('about_study')
    expect([{ asked: '' }, { asked: 'the weather' }, { asked: true }, { status: 'question', asked: 'question' }].map(alsoAsked)).toEqual([null, null, null, null])
  })

  it.each(['', 'not json', '{"status":"great"}', '{"status":', '[]', 'null'])('returns null for %j', (content) => {
    expect(readVerdict(content, 1, [])).toBeNull()
  })
})

describe('readNeedsHelp and readWish', () => {
  it('return the answer, or null for anything unexpected', () => {
    expect(readNeedsHelp('{"needs_help":true}')).toBe(true)
    expect(readNeedsHelp('```json\n{"needs_help":false}\n```')).toBe(false)
    expect(['{"needs_help":"maybe"}', '{}', 'no', ''].map(readNeedsHelp)).toEqual([null, null, null, null])
    expect(readWish('{"wish":"go_on"}')).toBe('go_on')
    expect(['{"wish":"yes"}', '{}', 'stop'].map(readWish)).toEqual([null, null, null])
  })
})

describe('readText', () => {
  it('returns the text, or nothing', () => {
    expect(readText('{"recap":"You said it was slow."}', 'recap')).toBe('You said it was slow.')
    expect(readText('{"line":"I mean your last visit."}', 'line')).toBe('I mean your last visit.')
    expect(['{"summary":"x"}', '{"recap":7}', 'oops'].map((content) => readText(content, 'recap'))).toEqual(['', '', ''])
  })
})
