import { describe, expect, it, vi } from 'vitest'
import { submitCardSortResponse } from '../card-sort'
import { submitTreeTestResponse } from '../tree-test'
import type { SupabaseClientType } from '../verification'

/** An interview study with one participant who is taking part. Records what is written. */
function interviewStudy() {
  const written: string[] = []
  const rows: Record<string, unknown> = {
    studies: { id: 'study-1', status: 'active', study_type: 'ai_interview', settings: {} },
    participants: { id: 'participant-1', status: 'in_progress', study_id: 'study-1' },
  }
  const from = (table: string) => {
    const query = {
      select: () => query,
      or: () => query,
      eq: () => query,
      single: async () => ({ data: rows[table], error: null }),
      insert: () => (written.push(table), query),
      update: () => (written.push(table), query),
      delete: () => (written.push(table), query),
      then: (done: (result: unknown) => unknown) => done({ data: [], error: null }),
    }
    return query
  }
  const rpc = vi.fn(async () => ({ data: 'completed', error: null }))
  return { supabase: { from, rpc } as unknown as SupabaseClientType, rpc, written }
}

describe('submissions of another study type', () => {
  it.each([
    ['card_sort', (supabase: SupabaseClientType) => submitCardSortResponse(supabase, 'abc', { sessionToken: 't', cardPlacements: {} })],
    ['tree_test', (supabase: SupabaseClientType) => submitTreeTestResponse(supabase, 'abc', { sessionToken: 't', responses: [] })],
  ])('a %s answer does not finish an interview', async (type, submit) => {
    const { supabase, rpc, written } = interviewStudy()
    const { success, error } = await submit(supabase)
    expect(success).toBe(false)
    expect(error?.message).toBe(`This endpoint is only for ${type} studies`)
    expect(rpc).not.toHaveBeenCalled()
    expect(written).toEqual([])
  })
})
