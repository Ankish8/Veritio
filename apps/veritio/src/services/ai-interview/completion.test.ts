import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ ended: [] as Array<Record<string, unknown>>, filters: [] as unknown[], error: null as { message: string } | null }))
const complete = vi.hoisted(() => vi.fn())

vi.mock('../response-prevention-service', () => ({ storeFingerprint: async () => ({ success: true }) }))
vi.mock('./session', () => ({ SESSION_COLUMNS: 'id', completeIfEnded: complete, turnsOf: async (_: unknown, id: string) => [`turns of ${id}`] }))
vi.mock('./tables', () => ({
  interviewTable: () => {
    const note = (kind: string) => (column: string, value: unknown) => (db.filters.push([kind, column, value]), query)
    const query: any = { select: () => query, eq: note('eq'), lt: note('lt'), then: (done: (reply: unknown) => void) => done({ data: db.ended, error: db.error }) }
    return query
  },
}))

import { completeLeftovers } from './completion'

const ended = (id: string) => ({ id, study_id: 's1', participant_id: `person of ${id}`, details: {}, state: { endReason: 'completed' }, studies: { share_code: 'abc' } })
const context = { enqueue: vi.fn(async () => undefined), logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }
const run = () => completeLeftovers({} as never, '2026-12-29T04:00:00Z', context as never)

describe('people who finished without being completed', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.assign(db, { ended: [], filters: [], error: null })
    complete.mockImplementation(async (_, session) => session)
  })

  it('are completed, with the follow-up work of any other response', async () => {
    db.ended = [ended('i1')]
    await run()
    expect(db.filters).toEqual([['eq', 'status', 'ended'], ['lt', 'ended_at', '2026-12-29T04:00:00Z'], ['eq', 'participants.status', 'in_progress']])
    expect(complete).toHaveBeenCalledWith({}, db.ended[0], ['turns of i1'], context.logger)
    expect(context.enqueue).toHaveBeenCalledWith({
      topic: 'response-submitted',
      data: { studyId: 's1', participantId: 'person of i1', studyType: 'ai_interview', shareCode: 'abc' },
    })
  })

  it('are not reported when they do not count', async () => {
    db.ended = [ended('i1')]
    complete.mockResolvedValue(null)
    await run()
    expect(context.enqueue).not.toHaveBeenCalled()
  })

  it('do not hold up each other', async () => {
    db.ended = [ended('i1'), ended('i2')]
    complete.mockRejectedValueOnce(new Error('down'))
    await run()
    expect(context.logger.error).toHaveBeenCalledTimes(1)
    expect(context.enqueue).toHaveBeenCalledTimes(1)
  })

  it('stop the hourly job when they cannot be loaded, so nobody is marked by mistake', async () => {
    db.error = { message: 'down' }
    await expect(run()).rejects.toThrow('down')
  })
})
