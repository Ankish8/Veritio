import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInMemorySupabase } from '../../test/in-memory-supabase'

const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }))

vi.mock('../../lib/supabase/motia-client', () => ({
  // The job builds its client once, when the module loads.
  createMotiaSupabaseClient: () => ({
    from: (table: string) => createInMemorySupabase(db.tables).from(table),
  }),
}))

const completeMultipartUpload = vi.fn()
const abortMultipartUpload = vi.fn()
const listUploadedParts = vi.fn()

vi.mock('../../services/storage/r2-client', () => ({
  completeMultipartUpload: (...args: unknown[]) => completeMultipartUpload(...args),
  abortMultipartUpload: (...args: unknown[]) => abortMultipartUpload(...args),
  listUploadedParts: (...args: unknown[]) => listUploadedParts(...args),
  isR2PermanentError: () => false,
  prepareSortedParts: (parts: unknown[]) => parts,
}))

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
const enqueue = vi.fn()

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const ONE_PART = [{ PartNumber: 1, ETag: 'etag' }]

function recording(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    study_id: 'study-1',
    participant_id: `participant-${id}`,
    storage_path: `path/${id}`,
    upload_id: `upload-${id}`,
    chunk_etags: ONE_PART,
    status: 'uploading',
    status_message: null,
    started_at: minutesAgo(180),
    updated_at: minutesAgo(120),
    completed_at: null,
    duration_ms: null,
    ...overrides,
  }
}

async function run() {
  const { handler } = await import('./cleanup-stale-recordings.step')
  await handler(undefined, { logger, enqueue } as never)
}

const find = (id: string) => db.tables.recordings.find((row) => row.id === id)!

describe('stale recordings job', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    completeMultipartUpload.mockResolvedValue(undefined)
    abortMultipartUpload.mockResolvedValue(undefined)
    listUploadedParts.mockResolvedValue([])
    enqueue.mockResolvedValue(undefined)
    db.tables = { recordings: [], participants: [] }
  })

  it('never closes a long recording that is still uploading', async () => {
    db.tables.recordings = [
      recording('two-hours-in', { started_at: minutesAgo(120), updated_at: minutesAgo(4) }),
      recording('slow-part', { started_at: minutesAgo(50), updated_at: minutesAgo(45) }),
    ]

    await run()

    expect(completeMultipartUpload).not.toHaveBeenCalled()
    expect(find('two-hours-in').status).toBe('uploading')
    expect(find('slow-part').status).toBe('uploading')
  })

  it('recovers a crashed recording and times it to its last part', async () => {
    const startedAt = '2026-12-28T10:00:00.000Z'
    const lastPartAt = '2026-12-28T10:40:00.000Z'
    vi.useFakeTimers({ now: Date.parse('2026-12-28T13:00:00.000Z'), toFake: ['Date'] })
    db.tables.recordings = [recording('crashed', { started_at: startedAt, updated_at: lastPartAt })]

    await run()
    vi.useRealTimers()

    expect(find('crashed')).toMatchObject({ status: 'ready', duration_ms: 40 * 60_000 })
    expect(enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: 'recording-finalized',
        data: expect.objectContaining({ resourceId: 'crashed' }),
      }),
    )
  })

  it('leaves the length open when no part was ever confirmed, even after a retry', async () => {
    db.tables.recordings = [recording('unconfirmed', { chunk_etags: [], updated_at: minutesAgo(180) })]
    listUploadedParts.mockResolvedValue(ONE_PART)
    completeMultipartUpload.mockRejectedValueOnce(new Error('socket hang up'))

    await run()
    expect(find('unconfirmed').status).toBe('failed')

    await run()
    expect(find('unconfirmed')).toMatchObject({ status: 'ready', duration_ms: null })
  })

  it('retries its own temporary failures without losing when the session ended', async () => {
    const lastPartAt = minutesAgo(90)
    db.tables.recordings = [recording('hiccup', { updated_at: lastPartAt })]
    completeMultipartUpload.mockRejectedValueOnce(new Error('socket hang up'))

    await run()
    expect(find('hiccup')).toMatchObject({ status: 'failed', updated_at: lastPartAt })

    await run()
    expect(find('hiccup').status).toBe('ready')
  })

  it.each([
    ['Failed to finalize on page unload - recoverable', true],
    ['Failed to finalize upload after 5 attempts - recoverable', true],
    ['Cleanup job failed to finalize - will retry', true],
    ['All chunk ETags are invalid - not recoverable', false],
    ['Non-retryable error: the audio could not be read', false],
  ])('failure "%s" is retried: %s', async (status_message, retried) => {
    db.tables.recordings = [recording('failed', { status: 'failed', status_message })]

    await run()

    expect(completeMultipartUpload).toHaveBeenCalledTimes(retried ? 1 : 0)
  })
})
