import { beforeEach, describe, expect, it, vi } from 'vitest'
import { startInterview, type InterviewGuide, type Turn } from '@veritio/interview-engine'

const db = vi.hoisted(() => ({
  session: null as Record<string, any> | null,
  turns: [] as Array<Record<string, any>>,
  /** What the database says when a step is saved. */
  save: 'ok' as 'ok' | 'someone was first' | 'down',
  abandoned: 0,
  completions: [] as unknown[],
  outcome: 'completed',
}))
const ai = vi.hoisted(() => ({ left: ['interview-ai-study', 'interview-ai-safety'], asked: [] as string[], counted: [] as unknown[] }))

vi.mock('../participant/submissions/verification', () => ({
  markParticipantCompleted: async (_: unknown, participantId: string, metadata: unknown) => {
    db.completions.push({ participantId, metadata })
    return { outcome: db.outcome, error: null }
  },
}))
vi.mock('./limits', () => ({
  mayAskModel: async (budget: string) => ai.left.includes(budget),
  countTokens: async (budget: string, studyId: string, tokens: number) => void ai.counted.push([budget, studyId, tokens]),
}))
vi.mock('./model', () => {
  const refuse = () => Promise.reject(new Error('no model'))
  return {
    interviewModel: () => ({ name: 'm', usage: { inputTokens: 90, outputTokens: 10 }, complete: ([{ content }]: Array<{ content: string }>) => (ai.asked.push(content.includes('"needs_help"') ? 'safety' : 'other'), refuse()) }),
    noModel: () => ({ name: null, usage: { inputTokens: 0, outputTokens: 0 }, complete: refuse }),
  }
})
vi.mock('./tables', () => ({
  interviewTable: (_: unknown, table: string) => {
    const query: any = { select: () => query, eq: () => query, order: () => query }
    query.limit = async () => ({ data: db.turns, error: null })
    query.single = query.maybeSingle = async () => ({ data: table === 'interview_sessions' ? db.session : null, error: null })
    return query
  },
  interviewRpc: async (_: unknown, __: string, args: Record<string, any>) => {
    if (db.save === 'down') return { data: null, error: { message: 'connection lost' } }
    if (db.save === 'someone was first') return { data: false, error: null }
    db.session = { ...db.session, state: args.p_state, revision: args.p_state.revision }
    db.turns.push(...args.p_turns.map(asRow))
    return { data: true, error: null }
  },
}))

import { resumeInterview, takeStep, type InterviewSession } from './session'

const guide: InterviewGuide = {
  version: 1, goal: 'Find out how people pay bills', language: 'en', minutes: 20, welcome: '', helpMessage: '',
  questions: [{ id: 'q1', ask: 'How do you pay your bills?', covers: [], required: true, probing: 'none', show: null }],
}
const asRow = ({ role, kind, text, questionId, atMs }: Turn) => ({ role, kind, text, question_id: questionId, at_ms: atMs })
const supabase = { from: () => ({ update: () => ({ eq: () => ({ eq: async () => void db.abandoned++ }) }) }) } as never

function begin(who: Partial<InterviewSession> = {}, startedAt = Date.now()): InterviewSession {
  const { state, turns } = startInterview(guide, 'text', startedAt)
  db.turns = turns.map(asRow)
  db.session = { id: 'i1', study_id: 's1', participant_id: 'p1', guide, state, revision: state.revision, details: { demographicData: { age: '30' } }, ...who }
  return db.session as InterviewSession
}
const answer = (session: InterviewSession, text = 'With my phone, once a month', revision = session.revision) =>
  takeStep(supabase, session, { revision, event: { type: 'answer', text }, seen: db.turns.length })

describe('one step of an interview', () => {
  beforeEach(() => Object.assign(db, { save: 'ok', abandoned: 0, completions: [], outcome: 'completed' }))

  it('returns only what is new', async () => {
    const { view } = await answer(begin())
    expect(view).toMatchObject({ applied: true, status: 'active' })
    expect(view.turns[0]).toMatchObject({ role: 'participant', text: 'With my phone, once a month' })
  })

  it('is not taken twice', async () => {
    const session = begin()
    const { view } = await answer(session, 'The same answer again', session.revision - 1)
    expect(view.applied).toBe(false)
    expect(db.turns.some(({ text }) => text === 'The same answer again')).toBe(false)
  })

  it('is not taken when another tab was first', async () => {
    const session = begin()
    db.save = 'someone was first'
    expect((await answer(session)).view.applied).toBe(false)
  })

  it('says so when it could not be saved', async () => {
    const session = begin()
    db.save = 'down'
    await expect(answer(session)).rejects.toMatchObject({ code: 'not_saved' })
  })

  it('says so when the participant was deleted in the meantime', async () => {
    const session = begin()
    Object.assign(db, { save: 'someone was first', session: null })
    await expect(answer(session)).rejects.toMatchObject({ code: 'not_found' })
  })

  it('counts what it used of the AI model, also when the step could not be saved', async () => {
    Object.assign(ai, { asked: [], counted: [] })
    const session = begin()
    db.save = 'down'
    await expect(answer(session)).rejects.toMatchObject({ code: 'not_saved' })
    expect(ai.counted).toEqual([['interview-ai-study', 's1', 100]])
  })

  it.each([
    ['only asks the AI model about safety when the study has used up its share', ['interview-ai-safety'], ['safety']],
    ['goes on without the AI model when that is used up too', [], []],
  ])('%s', async (_, left, asked) => {
    const before = ai.left
    Object.assign(ai, { left, asked: [], counted: [] })
    const { view } = await answer(begin())
    expect(view.applied).toBe(true)
    expect(view.turns.some(({ role }) => role === 'interviewer')).toBe(true)
    expect(ai.asked).toEqual(asked)
    expect(ai.counted).toEqual([['interview-ai-safety', 's1', expect.any(Number)]])
    ai.left = before
  })
})

describe('the end of an interview', () => {
  beforeEach(() => Object.assign(db, { save: 'ok', abandoned: 0, completions: [], outcome: 'completed' }))
  const end = (session: InterviewSession) => takeStep(supabase, session, { revision: session.revision, event: { type: 'end' }, seen: 0 })

  it('completes the participant on the server, with what other studies send', async () => {
    await answer(begin())
    const { view, completed } = await end(db.session as InterviewSession)
    expect(view).toMatchObject({ status: 'ended', progress: 1 })
    expect(completed?.participant_id).toBe('p1')
    expect(db.completions).toEqual([{ participantId: 'p1', metadata: { demographic_data: { age: '30' } } }])
  })

  it('does not count someone who left without an answer', async () => {
    const { completed } = await end(begin())
    expect(completed).toBeNull()
    expect(db).toMatchObject({ abandoned: 1, completions: [] })
  })

  it('never counts someone from the team who is trying it out', async () => {
    await answer(begin({ participant_id: null }))
    expect((await end(db.session as InterviewSession)).completed).toBeNull()
    expect(db).toMatchObject({ abandoned: 0, completions: [] })
  })

  it('is not an error for the participant when the plan’s limit is reached', async () => {
    db.outcome = 'response_limit_reached'
    await answer(begin())
    const { view, completed } = await end(db.session as InterviewSession)
    expect(view.status).toBe('ended')
    expect(completed).toBeNull()
  })

  it('is tried again on the next visit when completing failed', async () => {
    db.outcome = 'failed'
    await answer(begin())
    await expect(end(db.session as InterviewSession)).rejects.toMatchObject({ code: 'not_saved' })
    db.outcome = 'completed'
    expect((await resumeInterview(supabase, db.session as InterviewSession)).completed).not.toBeNull()
  })
})

describe('coming back', () => {
  beforeEach(() => Object.assign(db, { save: 'ok', abandoned: 0, completions: [], outcome: 'completed' }))

  it('repeats nothing after a reload', async () => {
    const { view } = await resumeInterview(supabase, begin())
    expect(view.turns.map(({ kind }) => kind)).toEqual(['welcome', 'question'])
  })

  it('welcomes them back after a longer break', async () => {
    const { view } = await resumeInterview(supabase, begin({}, Date.now() - 60 * 60_000))
    expect(view.turns.length).toBeGreaterThan(2)
    expect(view.turns.at(-1)).toMatchObject({ kind: 'question', text: 'How do you pay your bills?' })
  })
})
