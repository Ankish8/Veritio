import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyGuide, readyGuide, type GuideDraft } from '@veritio/interview-engine'

const db = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  study: { user_id: 'owner', study_type: 'ai_interview' } as Record<string, unknown> | null,
  letIn: true,
  reached: null as string | null,
}))

vi.mock('../feature-flag-service', () => ({ isFeatureEnabledFor: async () => db.letIn }))
vi.mock('./closing', () => ({ reachedLimit: async () => db.reached }))
vi.mock('./tables', () => ({
  interviewTable: () => {
    const query: any = { select: () => query, eq: () => query }
    query.maybeSingle = async () => ({ data: db.row, error: null })
    // Like the database: columns that are not sent keep their value.
    query.upsert = async (row: Record<string, unknown>) => {
      db.row = { ...db.row, ...row }
      return { error: null }
    }
    return query
  },
}))

import { getFinishedGuide, getGuide, getInterviewSummary, requireLaunchableInterview, saveGuide } from './guide'

const question = (id: string, ask: string): GuideDraft['questions'][number] => ({ id, ask, covers: [], required: true, probing: 'light', show: null })
const finished: GuideDraft = { ...emptyGuide(), goal: 'Learn how people pay their bills', questions: [question('q1', 'How do you pay your bills?')] }
const withGap: GuideDraft = { ...finished, minutes: 30, questions: [...finished.questions, question('q2', '')] }

const supabase = {
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.study, error: null }) }) }) }),
} as never
const study = { id: 's1', ownerId: 'owner' }

beforeEach(() => Object.assign(db, { row: null, study: { user_id: 'owner', study_type: 'ai_interview' }, letIn: true, reached: null }))

describe('editing the guide of a live study', () => {
  it('keeps interviewing with the last finished version', async () => {
    await saveGuide(supabase, 's1', finished)
    await saveGuide(supabase, 's1', withGap)

    expect(await getGuide(supabase, 's1')).toEqual(withGap)
    expect(await getFinishedGuide(supabase, 's1')).toEqual(readyGuide(finished))
    expect(await getInterviewSummary(supabase, study)).toEqual({ minutes: 20, language: 'en', ready: true })
  })

  it('moves on once the gap is filled', async () => {
    await saveGuide(supabase, 's1', finished)
    await saveGuide(supabase, 's1', { ...withGap, questions: [...finished.questions, question('q2', 'What annoys you?')] })
    expect((await getFinishedGuide(supabase, 's1'))?.questions).toHaveLength(2)
  })

  it('shows the preview what is in the builder', async () => {
    await saveGuide(supabase, 's1', finished)
    await saveGuide(supabase, 's1', withGap)
    expect(await getInterviewSummary(supabase, study, true)).toEqual({ minutes: 30, language: 'en', ready: false })
  })
})

describe('who can be interviewed', () => {
  it('nobody without a finished guide, or without access', async () => {
    expect(await getInterviewSummary(supabase, study)).toBeNull()
    await saveGuide(supabase, 's1', withGap)
    expect(await getInterviewSummary(supabase, study)).toBeNull()

    await saveGuide(supabase, 's1', finished)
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
