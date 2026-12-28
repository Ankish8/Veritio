import { describe, expect, it } from 'vitest'
import { advance, startInterview, type InterviewEvent, type InterviewGuide, type Turn } from '@veritio/interview-engine'
import { answeredCount, answersByQuestion, interviewMetrics, toInterviewResult, withoutExcluded, type InterviewResult } from './ai-interview'

const guide: InterviewGuide = {
  version: 1, goal: 'Find out how people pay bills', language: 'en', minutes: 20, welcome: '', helpMessage: '',
  questions: [
    { id: 'q1', ask: 'How do you pay your bills?', covers: ['Which app'], required: true, probing: 'light', show: null },
    { id: 'q2', ask: 'What happened the last time?', covers: [], required: true, probing: 'none', show: null },
    { id: 'q3', ask: 'What would you change?', covers: [], required: true, probing: 'none', show: null },
  ],
}

/** A real interview. Without a model, the interviewer asks everything and never follows up. */
async function interview(participantId: string, events: InterviewEvent[], withGuide = guide): Promise<InterviewResult> {
  let { state, turns } = startInterview(withGuide, 'text', 0)
  for (const [i, event] of events.entries()) {
    const step = await advance({ guide: withGuide, state, turns, event, now: (i + 1) * 30_000, complete: () => Promise.reject(new Error('no model')) })
    state = step.state
    turns = [...turns, ...step.turns]
  }
  return toInterviewResult(
    { id: `i-${participantId}`, participant_id: participantId, status: state.status, end_reason: state.endReason, guide: withGuide, state, active_ms: state.activeMs, started_at: '2026-12-28T10:00:00Z', last_activity_at: '2026-12-28T10:05:00Z', ended_at: null },
    turns
  )
}
const says = (text: string): InterviewEvent => ({ type: 'answer', text })

describe('answers by question', () => {
  it('collects what everyone said, in the order of the guide', async () => {
    const interviews = [
      await interview('ana', [says('With my phone, once a month'), says('It went fine, it took a minute'), says('One reminder for all of them')]),
      await interview('bo', [says('My sister does it for me'), { type: 'skip' }, { type: 'end' }]),
    ]
    const [first, second, third] = answersByQuestion(interviews, guide)
    expect(first.answers.map(({ participantId, text }) => [participantId, text])).toEqual([['ana', 'With my phone, once a month'], ['bo', 'My sister does it for me']])
    expect(second).toMatchObject({ skipped: 1, noAnswer: 0 })
    expect(second.answers).toHaveLength(1)
    // Bo left at the last question.
    expect(third).toMatchObject({ skipped: 0, noAnswer: 1 })
    expect(third.answers).toHaveLength(1)
  })

  it('keeps follow-ups with their question', () => {
    const turns: Turn[] = [
      { role: 'interviewer', kind: 'question', text: guide.questions[0].ask, questionId: 'q1', atMs: 0 },
      { role: 'participant', kind: 'answer', text: 'An app', questionId: 'q1', atMs: 1 },
      { role: 'interviewer', kind: 'follow_up', text: 'Which one?', questionId: 'q1', atMs: 2 },
      { role: 'participant', kind: 'answer', text: 'The one from my bank', questionId: 'q1', atMs: 3 },
    ]
    const { state } = startInterview(guide, 'text', 0)
    const result = toInterviewResult({ id: 'i', participant_id: 'p', status: 'active', end_reason: null, guide, state, active_ms: 3, started_at: '', last_activity_at: '', ended_at: null }, turns)
    expect(answersByQuestion([result], guide)[0].answers[0]).toMatchObject({ text: 'An app\n\nThe one from my bank', turns })
  })

  it('still shows a question that was removed or reworded later', async () => {
    const interviews = [await interview('ana', [says('With my phone, once a month'), says('It went fine, it took a minute')])]
    const later = { questions: [{ ...guide.questions[0], ask: 'How do you pay your bills today?' }, guide.questions[2]] }
    const results = answersByQuestion(interviews, later)
    expect(results.map(({ id, inGuide, reworded }) => [id, inGuide, reworded])).toEqual([['q1', true, true], ['q3', true, false], ['q2', false, false]])
    expect(results[0].ask).toBe('How do you pay your bills today?')
  })
})

describe('the numbers', () => {
  it('count only completed participants, but anyone who may need help', async () => {
    const interviews = [
      await interview('ana', [says('With my phone, once a month'), says('It went fine, it took a minute'), { type: 'end' }]),
      await interview('bo', [says('I want to kill myself')]),
    ]
    const metrics = interviewMetrics(interviews, [{ id: 'ana', status: 'completed' }, { id: 'bo', status: 'in_progress' }, { id: 'cy', status: 'abandoned' }, { id: 'di', status: 'abandoned' }])
    expect(metrics).toMatchObject({ totalParticipants: 4, completedParticipants: 1, abandonedParticipants: 2, completionRate: 25, mayNeedHelp: 1 })
    expect(metrics.averageDurationMs).toBe(interviews[0].activeMs)
  })

  it('count an answer that could not be checked, because the model was down', async () => {
    const answered = await interview('ana', [says('With my phone, once a month'), { type: 'skip' }, says('One reminder for all of them')])
    expect(answered.questions.map(({ outcome }) => outcome)).toEqual(['unread', 'declined', 'unread'])
    expect(answeredCount(answered)).toBe(2)
  })

  it('leave out everything about an excluded person', async () => {
    const interviews = [await interview('ana', [says('I want to kill myself')]), await interview('bo', [says('My sister does it for me'), { type: 'end' }])]
    const participants = [{ id: 'ana', status: 'completed' }, { id: 'bo', status: 'completed' }]
    const kept = withoutExcluded({ interviews, participants, flowResponses: [{ participant_id: 'ana' }] }, new Set(['ana']))
    expect(kept).toMatchObject({ interviews: [interviews[1]], participants: [participants[1]], flowResponses: [], metrics: { totalParticipants: 1, completedParticipants: 1, mayNeedHelp: 0 } })
  })

  it('are zero without anyone', () => {
    expect(interviewMetrics([], [])).toMatchObject({ completionRate: 0, averageDurationMs: 0, averageAnswers: 0 })
    expect(answersByQuestion([], guide).map(({ answers }) => answers.length)).toEqual([0, 0, 0])
  })
})
