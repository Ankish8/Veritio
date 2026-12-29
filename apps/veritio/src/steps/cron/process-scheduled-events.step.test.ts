import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInMemorySupabase } from '../../test/in-memory-supabase'

let tables: Record<string, Record<string, unknown>[]>

/** Runs once, just after the job has picked its batch. */
let afterPick: (() => void) | null

vi.mock('../../lib/supabase/motia-client', () => ({
  getMotiaSupabaseClient: () => ({
    from(table: string) {
      const query = createInMemorySupabase(tables).from(table)
      const update = query.update.bind(query)
      query.update = (changes) => {
        afterPick?.()
        afterPick = null
        return update(changes)
      }
      return query
    },
  }),
}))

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
const enqueue = vi.fn()

function event(id: number, minutesFromNow: number, status = 'pending') {
  return {
    id: `event-${id}`,
    job_id: `job-${id}`,
    topic: 'study-auto-close',
    data: { studyId: `study-${id}` },
    attempts: 0,
    status,
    scheduled_for: new Date(Date.now() + minutesFromNow * 60_000).toISOString(),
  }
}

async function run() {
  const { handler } = await import('./process-scheduled-events.step')
  await handler(undefined, { logger, enqueue } as never)
}

const countByStatus = () =>
  tables.scheduled_events.reduce<Record<string, number>>((counts, row) => {
    counts[row.status as string] = (counts[row.status as string] ?? 0) + 1
    return counts
  }, {})

describe('scheduled events job', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    enqueue.mockResolvedValue(undefined)
    afterPick = null
    tables = { scheduled_events: [] }
  })

  it('takes a backlog 100 at a time, oldest first, and leaves future events alone', async () => {
    tables.scheduled_events = [
      ...Array.from({ length: 130 }, (_, i) => event(i, -(i + 1))),
      event(500, 60),
    ]

    await run()
    expect(countByStatus()).toEqual({ done: 100, pending: 31 })
    expect(tables.scheduled_events.find((row) => row.id === 'event-129')?.status).toBe('done')
    expect(tables.scheduled_events.find((row) => row.id === 'event-0')?.status).toBe('pending')

    await run()
    expect(countByStatus()).toEqual({ done: 130, pending: 1 })
    expect(enqueue).toHaveBeenCalledTimes(130)
  })

  it('does not deliver an event another run claimed first', async () => {
    tables.scheduled_events = [event(1, -5), event(2, -4)]
    afterPick = () => {
      tables.scheduled_events[0].status = 'processing'
    }

    await run()

    expect(enqueue).toHaveBeenCalledTimes(1)
    expect(enqueue).toHaveBeenCalledWith({ topic: 'study-auto-close', data: { studyId: 'study-2' } })
  })

  it('does not deliver an event that has just been moved to a later time', async () => {
    tables.scheduled_events = [event(1, -5)]
    const later = event(1, 60).scheduled_for
    afterPick = () => {
      tables.scheduled_events[0].scheduled_for = later
    }

    await run()

    expect(enqueue).not.toHaveBeenCalled()
    expect(tables.scheduled_events[0]).toMatchObject({ status: 'pending', scheduled_for: later })
  })

  it('puts an event back when it cannot be delivered', async () => {
    tables.scheduled_events = [event(1, -5)]
    enqueue.mockRejectedValueOnce(new Error('queue is down'))

    await run()

    expect(tables.scheduled_events[0]).toMatchObject({
      status: 'pending',
      attempts: 1,
      last_error: 'queue is down',
    })
  })
})
