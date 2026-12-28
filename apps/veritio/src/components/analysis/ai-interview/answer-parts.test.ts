import { describe, expect, it } from 'vitest'
import type { Turn } from '@veritio/interview-engine'
import { answerParts } from './answer-parts'

const asks = (kind: Turn['kind'], text: string): Turn => ({ role: 'interviewer', kind, text, questionId: 'q1', atMs: 0 })
const says = (text: string): Turn => ({ role: 'participant', kind: 'answer', text, questionId: 'q1', atMs: 0 })
const read = (turns: Turn[]) => answerParts(turns).map(({ asked, said }) => [asked.map(({ text }) => text), said?.text ?? null])

describe('the parts of an answer', () => {
  it('put each follow-up in front of its answer and leave out the question', () => {
    expect(read([asks('question', 'How do you pay?'), says('An app'), asks('follow_up', 'Which one?'), says('From my bank'), asks('bridge', 'Okay.')])).toEqual([[[], 'An app'], [['Which one?'], 'From my bank']])
  })

  it('show a follow-up that got no answer, and a repeated one only once', () => {
    expect(read([asks('question', 'How do you pay?'), says('An app'), asks('follow_up', 'Which one?'), asks('follow_up', 'Which one?')])).toEqual([[[], 'An app'], [['Which one?'], null]])
  })
})
