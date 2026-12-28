import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiHandlerContext, ApiRequest } from '../../../lib/motia/types'

const limit = vi.fn()
vi.mock('../../../lib/supabase/motia-client', () => ({
  getMotiaSupabaseClient: () => ({ from: () => ({ select: () => ({ filter: () => ({ limit }) }) }) }),
}))

import { handler } from './upload-rrweb-chunk.step'

const upload = (events: unknown[]) =>
  handler(
    { pathParams: { snippetId: 'abc' }, body: { session_id: 's', chunk_index: 0, events } } as unknown as ApiRequest,
    { logger: {} } as unknown as ApiHandlerContext
  )

describe('session recording upload', () => {
  beforeEach(() => {
    limit.mockReset().mockResolvedValue({ data: [] })
  })

  it('accepts more events than the recorder sends at a time', async () => {
    // It gets as far as looking up the study, which does not exist here
    expect(await upload(Array(1_000).fill({ type: 3, data: {}, timestamp: 1 }))).toMatchObject({ status: 404 })
    expect(limit).toHaveBeenCalledOnce()
  })

  it('answers a huge list with one error instead of one per event', async () => {
    const error = await upload(Array(100_000).fill(0)).catch((e: unknown) => e)
    expect(error).toMatchObject({ issues: [{ code: 'too_big', path: ['events'] }] })
    expect(limit).not.toHaveBeenCalled()
  })

  it('still checks each event of an ordinary chunk', async () => {
    const error = await upload([{ type: 3 }, 'not an event']).catch((e: unknown) => e)
    expect(error).toMatchObject({ issues: [{ path: ['events', 1] }] })
  })
})
