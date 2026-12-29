import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInMemorySupabase } from '../../test/in-memory-supabase'
import type { StepModule } from './register-step'

/**
 * Sends requests through the adapter, the way the engine does. The handlers
 * used to read their options from a field the adapter never fills in, which a
 * test that calls a handler directly would not notice.
 */

let tables: Record<string, Record<string, unknown>[]>
const quickSearch = vi.fn()
const getParticipants = vi.fn()

const passThrough = (_req: unknown, _ctx: unknown, next: () => unknown) => next()

vi.mock('../supabase/motia-client', () => ({
  getMotiaSupabaseClient: () => createInMemorySupabase(tables),
}))
vi.mock('../../middlewares/auth.middleware', () => ({ authMiddleware: passThrough }))
vi.mock('../../middlewares/permissions.middleware', () => ({
  requireStudyEditor: () => passThrough,
  requirePanelAccess: () => passThrough,
}))
vi.mock('../../services/cross-study-search-service', () => ({
  quickSearch: (...args: unknown[]) => quickSearch(...args),
}))
vi.mock('../../services/panel/index', () => ({
  createPanelSegmentService: () => ({
    get: async () => ({ id: 'segment-1', participant_count: 3 }),
    getParticipants,
  }),
}))

type EngineHandler = (req: Record<string, unknown>) => Promise<{ status_code: number; body: any }>

async function request(step: StepModule, path_params: Record<string, string>, query_params: Record<string, string>) {
  const { registerStep } = await import('./register-step')
  let call: EngineHandler | undefined
  const engine = {
    registerFunction: (_id: string, handler: EngineHandler) => {
      call = handler
    },
    registerTrigger: vi.fn(),
  }
  registerStep(engine as never, 'steps::test', step)
  return call!({ path_params, query_params, headers: { 'x-user-id': 'user-1' } })
}

const inStudy = { studyId: 'study-1', recordingId: 'recording-1' }

describe('query options sent by the engine', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    tables = {
      recordings: [{ id: 'recording-1', study_id: 'study-1', deleted_at: null }],
      transcripts: [
        {
          id: 'transcript-1',
          recording_id: 'recording-1',
          status: 'completed',
          full_text: 'Hello there',
          segments: [{ start: 0, end: 900, text: 'Hello there', speaker: 'Speaker 1' }],
        },
      ],
      recording_events: [
        { id: 'a', recording_id: 'recording-1', event_type: 'click', timestamp_ms: 900 },
        { id: 'b', recording_id: 'recording-1', event_type: 'click', timestamp_ms: 5000 },
        { id: 'c', recording_id: 'recording-1', event_type: 'scroll', timestamp_ms: 5100 },
        { id: 'd', recording_id: 'recording-1', event_type: 'click', timestamp_ms: 12000 },
      ],
    }
  })

  it('exports a transcript in the format that was asked for', async () => {
    const step = await import('../../steps/api/recordings/export/export-transcript.step')

    const json = await request(step, inStudy, { format: 'json' })
    expect(json.body).toMatchObject({ transcript: { fullText: 'Hello there' } })

    // 'txt' is what the export menu sends.
    for (const format of ['txt', 'text']) {
      const text = await request(step, inStudy, { format })
      expect(text.status_code).toBe(200)
      expect(text.body).toContain('Hello there')
    }
  })

  it('filters recording events by type and time', async () => {
    const step = await import('../../steps/api/recordings/get-events.step')

    const { body } = await request(step, inStudy, {
      event_type: 'click',
      start_ms: '1000',
      end_ms: '10000',
    })

    expect(body.data.map((event: { id: string }) => event.id)).toEqual(['b'])
  })

  it('limits the people listed for a segment', async () => {
    getParticipants.mockResolvedValue([])
    const step = await import('../../steps/api/panel/segments/get-segment-participants.step')
    const segmentId = '11111111-1111-4111-8111-111111111111'

    await request(step, { segmentId }, { organizationId: 'org-1', limit: '25' })

    expect(getParticipants).toHaveBeenCalledWith('user-1', 'org-1', segmentId, 25)
  })

  it('searches studies for the typed text', async () => {
    quickSearch.mockResolvedValue({ data: { studies: [] }, error: null })
    const step = await import('../../steps/api/search/quick-search.step')
    const orgId = '11111111-1111-4111-8111-111111111111'

    const response = await request(step, { orgId }, { q: 'checkout', limit: '5' })

    expect(response.status_code).toBe(200)
    expect(quickSearch).toHaveBeenCalledWith(expect.anything(), orgId, 'user-1', 'checkout', { limit: 5 })
  })
})
