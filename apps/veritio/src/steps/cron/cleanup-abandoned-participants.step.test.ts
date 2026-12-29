import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInMemorySupabase } from '../../test/in-memory-supabase'

let tables: Record<string, Record<string, unknown>[]>
let failures: Record<string, string>

/** Runs once, just before the job marks the people it found. */
let beforeMarking: (() => void) | null

vi.mock('../../lib/supabase/motia-client', () => ({
  getMotiaSupabaseClient: () => ({
    from(table: string) {
      const query = createInMemorySupabase(tables, failures).from(table)
      const update = query.update.bind(query)
      query.update = (changes) => {
        beforeMarking?.()
        beforeMarking = null
        return update(changes)
      }
      return query
    },
  }),
}))

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

const participant = (id: string, startedMinutesAgo: number, status = 'in_progress') => ({
  id,
  study_id: 'study-1',
  status,
  started_at: minutesAgo(startedMinutesAgo),
  completed_at: null,
})

const upload = (participantId: string, lastPartMinutesAgo: number, status = 'uploading') => ({
  participant_id: participantId,
  status,
  updated_at: minutesAgo(lastPartMinutesAgo),
})

async function run() {
  const { handler } = await import('./cleanup-abandoned-participants.step')
  await handler(undefined, { logger } as never)
}

const statusOf = (id: string) => tables.participants.find((p) => p.id === id)?.status

describe('abandoned participants job', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    failures = {}
    beforeMarking = null
    tables = { participants: [], recordings: [], panel_study_participations: [] }
  })

  it('leaves someone alone while their recording is still uploading', async () => {
    tables.participants = [participant('long-session', 150)]
    tables.recordings = [upload('long-session', 5)]

    await run()

    expect(statusOf('long-session')).toBe('in_progress')
  })

  it('marks people who stopped, whether or not they were recording', async () => {
    tables.participants = [participant('crashed', 150), participant('left', 90), participant('new', 20)]
    tables.recordings = [upload('crashed', 80), upload('left', 85, 'ready')]
    tables.panel_study_participations = [
      { participant_id: 'crashed', status: 'started' },
      { participant_id: 'new', status: 'started' },
    ]

    await run()

    expect(statusOf('crashed')).toBe('abandoned')
    expect(statusOf('left')).toBe('abandoned')
    expect(statusOf('new')).toBe('in_progress')
    expect(tables.panel_study_participations.map((row) => row.status)).toEqual(['abandoned', 'started'])
  })

  it('leaves someone alone who finished just before being marked', async () => {
    tables.participants = [participant('finished', 90), participant('left', 90)]
    tables.panel_study_participations = [
      { participant_id: 'finished', status: 'started' },
      { participant_id: 'left', status: 'started' },
    ]
    beforeMarking = () => {
      tables.participants[0].status = 'completed'
    }

    await run()

    expect(statusOf('finished')).toBe('completed')
    expect(statusOf('left')).toBe('abandoned')
    expect(tables.panel_study_participations.map((row) => row.status)).toEqual(['started', 'abandoned'])
  })

  it('marks nobody when it cannot tell who is still recording', async () => {
    tables.participants = [participant('unknown', 150)]
    failures = { recordings: 'connection reset' }

    await run()

    expect(statusOf('unknown')).toBe('in_progress')
    expect(logger.error).toHaveBeenCalledWith('Failed to check for live recordings', {
      error: { message: 'connection reset' },
    })
  })
})
