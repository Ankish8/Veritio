import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyGuide, readyGuide, type GuideDraft } from '@veritio/interview-engine'

const db = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  study: { user_id: 'owner', study_type: 'ai_interview' } as Record<string, unknown> | null,
  letIn: true,
  reached: null as string | null,
}))

vi.mock('../feature-flag-service', () => ({ isFeatureEnabledFor: async () => db.letIn }))
vi.mock('./closing', () => ({ reachedLimit: async () => db.reached }))
vi.mock('./tables', async (original) => ({
  ...(await original<typeof import('./tables')>()),
  interviewTable: () => {
    const query: any = { select: () => query, eq: () => query, then: (done: (reply: unknown) => void) => done({ error: null }) }
    query.update = (changes: Record<string, unknown>) => ((db.row = { ...db.row, ...changes }), query)
    query.maybeSingle = async () => ({ data: db.row, error: null })
    // Like the database: columns that are not sent keep their value.
    query.upsert = async (row: Record<string, unknown>) => {
      db.row = { ...db.row, ...row }
      return { error: null }
    }
    return query
  },
}))

import { getFinishedGuide, getGuide, getInterviewSummary, publishGuide, requireLaunchableInterview, saveGuide } from './guide'

const question = (id: string, ask: string): GuideDraft['questions'][number] => ({ id, ask, covers: [], required: true, probing: 'light', show: null })
const finished: GuideDraft = { ...emptyGuide(), goal: 'Learn how people pay their bills', questions: [question('q1', 'How do you pay your bills?')] }
const withGap: GuideDraft = { ...finished, minutes: 30, questions: [...finished.questions, question('q2', '')] }

const supabase = {
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.study, error: null }) }) }) }),
} as never
const study = { id: 's1', ownerId: 'owner' }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  Object.assign(db, { row: null, study: { user_id: 'owner', study_type: 'ai_interview' }, letIn: true, reached: null })
})
afterEach(() => void vi.useRealTimers())

const wait = (seconds: number) => void vi.setSystemTime(Date.now() + seconds * 1000)
async function launch(guide: GuideDraft) {
  await saveGuide(supabase, 's1', guide)
  await publishGuide(supabase, 's1')
}
const asking = (ask: string): GuideDraft => ({ ...finished, questions: [question('q1', ask)] })
const firstQuestion = async () => (await getFinishedGuide(supabase, 's1'))?.questions[0].ask

describe('editing the guide of a live study', () => {
  it('keeps interviewing with the last finished version', async () => {
    await launch(finished)
    await saveGuide(supabase, 's1', withGap)
    wait(3600)

    expect(await getGuide(supabase, 's1')).toEqual(withGap)
    expect(await getFinishedGuide(supabase, 's1')).toEqual(readyGuide(finished))
    expect(await getInterviewSummary(supabase, study)).toEqual({ minutes: 20, language: 'en', ready: true })
  })

  it('asks nobody a half-typed question', async () => {
    await launch(asking('How do you pay your bills?'))
    wait(600)
    // The builder saves while someone types, however long that takes.
    for (const ask of ['How', 'How do you pay', 'How do you pay your re']) {
      await saveGuide(supabase, 's1', asking(ask))
      wait(50)
      expect(await firstQuestion()).toBe('How do you pay your bills?')
    }
    await saveGuide(supabase, 's1', asking('How do you pay your rent?'))
    wait(59)
    expect(await firstQuestion()).toBe('How do you pay your bills?')
    wait(1)
    expect(await firstQuestion()).toBe('How do you pay your rent?')
  })

  it('keeps a finished change while the next one is being typed', async () => {
    await launch(asking('How do you pay your bills?'))
    await saveGuide(supabase, 's1', asking('How do you pay your rent?'))
    wait(60)
    await saveGuide(supabase, 's1', asking('How'))
    expect(await firstQuestion()).toBe('How do you pay your rent?')
  })

  it('shows the preview what is in the builder', async () => {
    await launch(finished)
    await saveGuide(supabase, 's1', withGap)
    expect(await getInterviewSummary(supabase, study, true)).toEqual({ minutes: 30, language: 'en', ready: false })
  })
})

describe('who can be interviewed', () => {
  it('nobody without a finished guide, or without access', async () => {
    expect(await getInterviewSummary(supabase, study)).toBeNull()
    await launch(withGap)
    expect(await getInterviewSummary(supabase, study)).toBeNull()

    await launch(finished)
    expect(await getInterviewSummary(supabase, study)).not.toBeNull()
    db.letIn = false
    expect(await getInterviewSummary(supabase, study)).toBeNull()
    expect(await getInterviewSummary(supabase, study, true)).toBeNull()
  })
})

describe('launching', () => {
  it('works with a finished guide', async () => {
    await saveGuide(supabase, 's1', finished)
    await expect(requireLaunchableInterview(supabase, 's1')).resolves.toBeUndefined()
  })

  it('says what is missing, also when an earlier version was finished', async () => {
    await saveGuide(supabase, 's1', finished)
    await saveGuide(supabase, 's1', withGap)
    await expect(requireLaunchableInterview(supabase, 's1')).rejects.toMatchObject({
      code: 'not_ready',
      message: 'The interview guide is not finished. Question 2: Write the question.',
    })
  })

  it('is refused when it would close again right away', async () => {
    await saveGuide(supabase, 's1', finished)
    db.reached = 'The close date has passed.'
    await expect(requireLaunchableInterview(supabase, 's1')).rejects.toMatchObject({ code: 'not_ready', message: 'The close date has passed.' })
  })

  it('is refused when the owner was not let in', async () => {
    await saveGuide(supabase, 's1', finished)
    db.letIn = false
    await expect(requireLaunchableInterview(supabase, 's1')).rejects.toMatchObject({ code: 'not_available' })
  })
})
