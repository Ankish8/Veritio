import { beforeEach, describe, expect, it, vi } from 'vitest'

const schedule = vi.hoisted(() => vi.fn())
vi.mock('../scheduler-service', () => ({ scheduleEvent: schedule }))

import { keepClosingLimits, reachedLimit, withStoredLimits } from './closing'

const DAY = 24 * 60 * 60_000
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString()
const db = { rule: null as unknown, completed: 0, saved: null as any, study: {} }
const supabase = {
  from: (table: string) => {
    const query: any = { eq: () => query, select: () => query, update: (values: unknown) => ((db.saved = values), query) }
    query.single = async () => ({ data: { ...live, ...db.saved }, error: null })
    query.maybeSingle = async () => ({ data: { ...live, ...db.study, closing_rule: db.rule }, error: null })
    query.then = (done: (reply: unknown) => void) => done({ count: table === 'participants' ? db.completed : null })
    return query
  },
} as never
const live = { id: 's1', study_type: 'ai_interview', launched_at: '2026-12-01T00:00:00Z', closing_rule: { type: 'none' } }
const keep = (study: object = {}) => keepClosingLimits(supabase, { ...live, ...study } as never)

beforeEach(() => {
  Object.assign(db, { rule: null, completed: 0, saved: null, study: {} })
  schedule.mockReset().mockResolvedValue('job')
})

describe('when a launched interview closes', () => {
  it('stores the limits that Settings show, and plans the date', async () => {
    const { closing_rule } = await keep()
    expect(closing_rule).toMatchObject({ type: 'both', maxParticipants: 100 })
    const { closeDate } = closing_rule as { closeDate: string }
    expect((new Date(closeDate).getTime() - Date.now()) / DAY).toBeCloseTo(30, 0)
    expect(schedule).toHaveBeenCalledWith({ topic: 'study-auto-close', data: { studyId: 's1', reason: 'date' }, scheduledFor: new Date(closeDate), jobId: 'study-close-s1' })
  })

  it('keeps the limit someone chose', async () => {
    expect((await keep({ closing_rule: { type: 'both', maxParticipants: 12 } })).closing_rule).toMatchObject({ maxParticipants: 12, closeDate: expect.any(String) })
  })

  it('changes nothing once both are stored, in a draft, or in another study type', async () => {
    await keep({ closing_rule: { type: 'both', maxParticipants: 12, closeDate: inDays(3) } })
    await keep({ launched_at: null })
    await keep({ study_type: 'survey' })
    expect(db.saved).toBeNull()
    expect(schedule).not.toHaveBeenCalled()
  })

  it('does not undo a launch when it could not be planned', async () => {
    const problem = vi.spyOn(console, 'error').mockImplementation(() => {})
    schedule.mockRejectedValue(new Error('down'))
    expect(await keep()).toMatchObject(live)
    expect(db.saved).toBeNull()
    expect(problem).toHaveBeenCalled()
    problem.mockRestore()
  })
})

describe('saving a study from a builder that does not know the stored limits', () => {
  const stored = { type: 'both', closeDate: inDays(10), maxParticipants: 20 }
  const save = (sent: object, study: object = {}, rule: unknown = stored) => {
    Object.assign(db, { rule, study })
    return withStoredLimits(supabase, 's1', sent)
  }

  it('keeps them, and takes what someone changed', async () => {
    expect(await save({ type: 'none' })).toEqual(stored)
    expect(await save({ type: 'both' })).toEqual(stored)
    expect(await save({ type: 'both', maxParticipants: 50 })).toEqual({ ...stored, maxParticipants: 50 })
    const both = { type: 'both', closeDate: inDays(3), maxParticipants: 50 }
    expect(await save(both)).toEqual(both)
  })

  it('leaves drafts and other study types alone', async () => {
    expect(await save({ type: 'none' }, { launched_at: null })).toEqual({ type: 'none' })
    expect(await save({ type: 'none' }, { study_type: 'survey' })).toEqual({ type: 'none' })
  })

  it('fails when they cannot be loaded, because the study would lose them', async () => {
    const query: any = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: null, error: { message: 'down' } }) }
    await expect(withStoredLimits({ from: () => query } as never, 's1', { type: 'none' })).rejects.toThrow('down')
  })

  it('leaves the rest to the defaults when nothing was stored', async () => {
    const rule = await save({ type: 'none' }, {}, null)
    expect((await keep({ closing_rule: rule })).closing_rule).toMatchObject({ type: 'both', maxParticipants: 100, closeDate: expect.any(String) })
  })
})

describe('opening a study again', () => {
  it.each([
    ['nothing is stored yet', { type: 'none' }, 100, null],
    ['there is time and room left', { closeDate: inDays(1), maxParticipants: 5 }, 4, null],
    ['the date has passed', { closeDate: inDays(-1), maxParticipants: 5 }, 0, 'The close date of this study has passed'],
    ['it is full', { closeDate: inDays(1), maxParticipants: 5 }, 5, 'reached its limit of 5 participants. Raise the limit'],
    ['it is full and cannot take more', { closeDate: inDays(1), maxParticipants: 100 }, 101, 'Duplicate it to interview more people'],
  ])('when %s', async (_, rule, completed, reason) => {
    Object.assign(db, { rule, completed })
    const answer = await reachedLimit(supabase, 's1')
    if (reason) expect(answer).toContain(reason)
    else expect(answer).toBeNull()
  })
})
