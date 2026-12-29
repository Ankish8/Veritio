import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInMemorySupabase } from '../../../test/in-memory-supabase'

let tables: Record<string, Record<string, unknown>[]>

vi.mock('../../../lib/supabase/motia-client', () => ({
  getMotiaSupabaseClient: () => createInMemorySupabase(tables),
}))
vi.mock('../../../services/storage/r2-client', () => ({
  getPlaybackUrl: async (path: string) => `https://storage.example/${path}`,
}))
// Loads the auth client, which needs a configured app.
vi.mock('../../../middlewares/auth.middleware', () => ({ authMiddleware: vi.fn() }))
vi.mock('../../../middlewares/session-auth.middleware', () => ({ sessionAuthMiddleware: vi.fn() }))
vi.mock('../../../middlewares/permissions.middleware', () => ({
  requireStudyEditor: () => vi.fn(),
  requireStudyViewer: () => vi.fn(),
}))

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
const RECORDING_ID = '11111111-1111-4111-8111-111111111111'

/** Asks for the same recording the way a researcher and a participant do. */
async function playAs(who: 'researcher' | 'participant') {
  const { handler } =
    who === 'researcher'
      ? await import('./get-playback-url.step')
      : await import('./get-participant-playback-url.step')
  return handler(
    {
      body: undefined,
      queryParams: {},
      pathParams: { studyId: 'study-1', recordingId: RECORDING_ID },
      headers: { 'x-participant-id': 'participant-1' },
    } as never,
    { logger } as never,
  )
}

function givenRecording(row: Record<string, unknown>) {
  tables = {
    recordings: [
      {
        id: RECORDING_ID,
        study_id: 'study-1',
        participant_id: 'participant-1',
        storage_path: 'study-1/answer.webm',
        status: 'completed',
        completed_at: '2026-12-28T12:00:00.000Z',
        deleted_at: null,
        ...row,
      },
    ],
  }
}

describe.each(['researcher', 'participant'] as const)('playing a recording as a %s', (who) => {
  beforeEach(() => vi.clearAllMocks())

  it.each(['ready', 'transcribing', 'completed'])('plays while it is %s', async (status) => {
    givenRecording({ status })

    expect(await playAs(who)).toMatchObject({
      status: 200,
      body: { playback_url: 'https://storage.example/study-1/answer.webm' },
    })
  })

  it('plays when only the transcript failed', async () => {
    givenRecording({ status: 'failed' })

    expect((await playAs(who)).status).toBe(200)
  })

  it('refuses when the upload itself failed', async () => {
    givenRecording({ status: 'failed', completed_at: null })

    expect((await playAs(who)).status).toBe(400)
  })

  it('refuses once it is deleted', async () => {
    givenRecording({ status: 'deleted', deleted_at: '2026-12-28T13:00:00.000Z' })

    expect((await playAs(who)).status).toBe(404)
  })
})
