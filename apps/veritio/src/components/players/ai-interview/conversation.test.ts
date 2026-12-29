import { describe, expect, it } from 'vitest'
import type { InterviewTurn } from '@/lib/ai-interview/types'
import { groupTurns, latestLinesFrom, leavesQuietly, lineLanguage, mergeTurns, putBack, wasHeard, withoutHeard } from './conversation'

const turn = (position: number, role: InterviewTurn['role'], text = `turn ${position}`): InterviewTurn => ({
  position,
  role,
  kind: role === 'participant' ? 'answer' : 'question',
  text,
  questionId: 'bills',
})

describe('mergeTurns', () => {
  it('adds new turns in order and keeps none twice', () => {
    const known = [turn(0, 'interviewer'), turn(1, 'participant')]
    const merged = mergeTurns(known, [turn(3, 'participant'), turn(1, 'participant'), turn(2, 'interviewer')])

    expect(merged.map(({ position }) => position)).toEqual([0, 1, 2, 3])
  })
})

describe('wasHeard', () => {
  const step = { event: { type: 'answer' as const, text: 'Yes' }, revision: 4, seen: 3 }

  it('finds the answer among the turns that came after it was sent', () => {
    expect(wasHeard(step, [turn(3, 'participant', 'Yes')])).toBe(true)
  })

  it('is not fooled by the same words from before, or from the interviewer', () => {
    expect(wasHeard(step, [turn(1, 'participant', 'Yes'), turn(4, 'interviewer', 'Yes')])).toBe(false)
  })

  it('has nothing to look for when there was no text', () => {
    expect(wasHeard({ ...step, event: { type: 'skip' } }, [])).toBe(true)
  })
})

describe('withoutHeard', () => {
  const heard = [turn(2, 'participant', 'By phone'), turn(3, 'interviewer', 'And cash?')]

  it.each([
    ['By phone', ''],
    [' By phone\n', ''],
    [putBack('By phone', 'And in cash'), 'And in cash'],
    ['By phone and in cash', 'By phone and in cash'],
    ['And cash?', 'And cash?'],
    ['', ''],
  ])('turns %j into %j', (draft, left) => {
    expect(withoutHeard(draft, heard)).toBe(left)
  })
})

describe('latestLinesFrom', () => {
  it('starts after the last answer', () => {
    expect(latestLinesFrom([turn(0, 'interviewer'), turn(1, 'participant'), turn(2, 'interviewer')])).toBe(2)
    expect(latestLinesFrom([turn(0, 'interviewer'), turn(1, 'interviewer')])).toBe(0)
  })
})

describe('groupTurns', () => {
  const positions = (turns: InterviewTurn[]) => groupTurns(turns).map((group) => group.map(({ position }) => position))
  const line = (position: number, kind: InterviewTurn['kind']) => ({ ...turn(position, 'interviewer'), kind })

  it('keeps the lines of one person together', () => {
    expect(positions([line(0, 'welcome'), line(1, 'question'), turn(2, 'participant'), line(3, 'bridge'), line(4, 'question')])).toEqual([
      [0, 1],
      [2],
      [3, 4],
    ])
  })

  it('starts anew after a question that was skipped', () => {
    expect(positions([line(0, 'question'), line(1, 'bridge'), line(2, 'bridge'), line(3, 'question')])).toEqual([[0], [1, 2, 3]])
  })

  it('sets the goodbye apart when they stop in the middle', () => {
    expect(positions([line(0, 'welcome'), line(1, 'question'), line(2, 'goodbye')])).toEqual([[0, 1], [2]])
    expect(positions([line(0, 'check_in'), line(1, 'goodbye')])).toEqual([[0], [1]])
  })
})

describe('leavesQuietly', () => {
  const line = (position: number, kind: InterviewTurn['kind']) => ({ ...turn(position, 'interviewer'), kind })
  const checkIn = [turn(0, 'participant'), line(1, 'check_in')]

  it('is so for whoever stops at the check-in, with the button or in their own words', () => {
    expect(leavesQuietly({ turns: [...checkIn, line(2, 'goodbye')], endReason: 'participant' })).toBe(true)
    expect(leavesQuietly({ turns: [...checkIn, turn(2, 'participant', 'No more please'), line(3, 'goodbye')], endReason: 'participant' })).toBe(true)
  })

  it('is so after the help message', () => {
    expect(leavesQuietly({ turns: [turn(0, 'participant'), line(1, 'help')], endReason: 'distress' })).toBe(true)
  })

  it('is not so for people who went on, or who simply end the interview', () => {
    const wentOn = [...checkIn, line(2, 'bridge'), line(3, 'question'), line(4, 'goodbye')]
    expect(leavesQuietly({ turns: wentOn, endReason: 'participant' })).toBe(false)
    expect(leavesQuietly({ turns: [line(0, 'question'), line(1, 'goodbye')], endReason: 'participant' })).toBe(false)
  })
})

describe('putBack', () => {
  it('goes in front of what was typed since', () => {
    expect(putBack('First', 'Second')).toBe('First\n\nSecond')
    expect(putBack('First', ' ')).toBe('First')
    expect(putBack('', 'Second')).toBe('Second')
  })
})

describe('lineLanguage', () => {
  it('follows the script, because people may write in either language', () => {
    expect(lineLanguage('आपने बिल कैसे भरा?', 'en')).toBe('hi')
    expect(lineLanguage('How did you pay?', 'en')).toBe('en')
    expect(lineLanguage('Aapne bill kaise bhara?', 'hi')).toBe('hi-Latn')
  })
})
