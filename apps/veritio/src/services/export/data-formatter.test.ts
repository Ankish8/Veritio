import { describe, expect, it } from 'vitest'
import type { InterviewResult } from '../results/ai-interview'
import { formatExportBatch } from './data-formatter'

const guide = { questions: [{ id: 'q1', ask: 'How do you pay your bills?' }] }

function interview(participantId: string, text: string): InterviewResult {
  return {
    id: `i-${participantId}`, participantId, status: 'ended', endReason: 'completed', language: 'en', minutes: 20, activeMs: 60_000,
    startedAt: '', lastActivityAt: '', endedAt: null, mayNeedHelp: false,
    questions: [{ id: 'q1', ask: guide.questions[0].ask, covers: ['Which app'], covered: [], required: true, followUps: 0, outcome: 'answered' }],
    turns: [
      { role: 'interviewer', kind: 'question', text: guide.questions[0].ask, questionId: 'q1', atMs: 0 },
      { role: 'participant', kind: 'answer', text, questionId: 'q1', atMs: 1000 },
    ],
  }
}

describe('the background export of interviews', () => {
  it('has the answers of this batch, and nothing about what a good answer covers', () => {
    const interviews = [interview('ana', 'With my phone'), interview('bo', 'My sister does it')]
    const batch = formatExportBatch('ai_interview', [{ id: 'bo' }, { id: 'nobody' }], [], { guide, interviews })
    expect(batch.headers).toHaveLength(batch.rows[0].length)
    expect(batch.rows).toEqual([['bo', 1, 'How do you pay your bills?', 'Answered', 'My sister does it', '']])
  })
})
