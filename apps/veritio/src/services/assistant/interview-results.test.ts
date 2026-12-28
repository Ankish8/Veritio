import { describe, expect, it } from 'vitest'
import { guideDraftSchema, type Turn } from '@veritio/interview-engine'
import { markParticipantText } from '../../lib/untrusted-text'
import type { InterviewResult } from '../results/ai-interview'
import type { InterviewOverviewData } from '../results/ai-interview-overview'
import { summarizeInterviews } from './interview-results'

const guide = (questions: Array<{ id: string; ask: string }>) =>
  guideDraftSchema.parse({ goal: 'SECRET-GOAL', questions: questions.map((question) => ({ ...question, covers: ['SECRET-COVER'] })) })

/** Someone who gave these answers, by question id. */
function interview(participantId: string, answers: Record<string, string>, questions: Array<{ id: string; ask: string }>): InterviewResult {
  const turns = Object.entries(answers).map(([questionId, text]): Turn => ({ role: 'participant', kind: 'answer', text, questionId, atMs: 0 }))
  return {
    id: `i-${participantId}`,
    participantId,
    status: 'ended',
    endReason: 'completed',
    language: 'en',
    minutes: 20,
    activeMs: 60_000,
    startedAt: '2026-12-01T10:00:00Z',
    lastActivityAt: '2026-12-01T10:05:00Z',
    endedAt: '2026-12-01T10:05:00Z',
    mayNeedHelp: false,
    questions: questions.map(({ id, ask }) => ({ id, ask, covers: ['SECRET-COVER'], covered: [], required: true, followUps: 0, outcome: answers[id] ? 'answered' : 'declined' })),
    turns,
  }
}

function overview(questions: Array<{ id: string; ask: string }>, interviews: InterviewResult[], unfinished: string[] = []): InterviewOverviewData {
  return {
    study: { id: 's1', title: 'Paying bills', status: 'active', study_type: 'ai_interview', description: null, share_code: 'abc', settings: {}, launched_at: null, created_at: null },
    guide: guide(questions),
    interviews,
    participants: interviews.map(({ participantId }) => ({ id: participantId, status: unfinished.includes(participantId) ? 'in_progress' : 'completed' })),
    metrics: { totalParticipants: 3, completedParticipants: 2, abandonedParticipants: 0, overLimitParticipants: 0, completionRate: 66.666, averageDurationMs: 60_000.4, averageAnswers: 1.55, mayNeedHelp: 0 },
    flowQuestions: [],
    flowResponses: [],
  }
}

const TWO = [{ id: 'q1', ask: 'How do you pay your bills?' }, { id: 'q2', ask: 'What would you change?' }]
const size = (result: unknown) => JSON.stringify(markParticipantText(result)).length

describe('interview results for an AI reader', () => {
  const people = [interview('p1', { q1: 'With an app', q2: 'Reminders' }, TWO), interview('p2', { q1: 'At the shop' }, TWO), interview('p3', { q1: 'NOT-FINISHED' }, TWO)]

  it('counts only people who finished', () => {
    const summary = summarizeInterviews(overview(TWO, people, ['p3']))
    expect(summary).toMatchObject({
      study: { id: 's1', title: 'Paying bills', status: 'active' },
      metrics: { completionRate: 67, averageDurationMs: 60_000, averageAnswers: 1.6 },
      questions: [
        { id: 'q1', question: 'How do you pay your bills?', answerCount: 2, skippedCount: 0, sampleResponses: ['With an app', 'At the shop'] },
        { id: 'q2', answerCount: 1, skippedCount: 1, sampleResponses: ['Reminders'] },
      ],
    })
    expect(JSON.stringify(summary)).not.toContain('NOT-FINISHED')
  })

  it('never contains the goal or what a good answer covers', () => {
    const data = overview(TWO, people)
    expect(JSON.stringify([summarizeInterviews(data), summarizeInterviews(data, 'q1')])).not.toContain('SECRET')
  })

  it('reads the answers to one question', () => {
    expect(summarizeInterviews(overview(TWO, people, ['p3']), 'q1')).toMatchObject({
      question: { id: 'q1', answerCount: 2 },
      answers: [{ outcome: 'Answered', answer: 'With an app' }, { outcome: 'Answered', answer: 'At the shop' }],
      _note: expect.stringContaining('2 of 2 answers'),
    })
    expect(summarizeInterviews(overview(TWO, people), 'q9')).toEqual({ error: 'There is no question with the id q9. The ids are q1, q2.' })
  })

  it('stays small enough to be read whole, however much people said', () => {
    const many = Array.from({ length: 30 }, (_, index) => ({ id: `question${index}`, ask: 'Why? '.repeat(80) }))
    const talkative = Array.from({ length: 200 }, (_, index) => interview(`p${index}`, Object.fromEntries(many.map(({ id }) => [id, '<b>&'.repeat(500)])), many))
    const data = overview(many, talkative)

    const all = summarizeInterviews(data)
    expect(size(all)).toBeLessThanOrEqual(7500)
    expect(all.questions).toHaveLength(30)

    const one = summarizeInterviews(data, 'question7')
    expect(size(one)).toBeLessThanOrEqual(7500)
    expect((one.answers as unknown[]).length).toBeGreaterThan(0)
  })
})
