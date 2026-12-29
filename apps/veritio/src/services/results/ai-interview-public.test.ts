import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { getPublicInterviewNumbers } from './ai-interview-public'

const TABLES: Record<string, unknown[]> = {
  participants: [
    { id: 'ana', status: 'completed' },
    { id: 'bo', status: 'completed' },
    { id: 'cy', status: 'in_progress' },
    { id: 'di', status: 'abandoned' },
    { id: 'eli', status: 'completed' },
    { id: 'fay', status: 'abandoned' },
    { id: 'gus', status: 'abandoned' },
  ],
  interview_sessions: [
    { participant_id: 'ana', status: 'ended', active_ms: 300_000, interview_turns: [{ count: 4 }] },
    { participant_id: 'bo', status: 'ended', active_ms: 420_000, interview_turns: [{ count: 5 }] },
    { participant_id: 'cy', status: 'active', active_ms: 20_000, interview_turns: [{ count: 1 }] },
    { participant_id: 'eli', status: 'ended', active_ms: 999_000, interview_turns: [{ count: 9 }] },
    // Finished after the response limit was reached.
    { participant_id: 'fay', status: 'ended', active_ms: 777_000, interview_turns: [{ count: 7 }] },
    // Left without a single answer.
    { participant_id: 'gus', status: 'ended', active_ms: 5_000, interview_turns: [{ count: 0 }] },
    { participant_id: null, status: 'ended', active_ms: 888_000, interview_turns: [{ count: 8 }] },
  ],
  participant_analysis_flags: [
    { participant_id: 'eli', is_excluded: true },
    { participant_id: 'ana', is_excluded: false },
  ],
}

/** Remembers what was asked for. Any other table fails. */
function database(asked: Array<[table: string, columns: string]> = []): SupabaseClient {
  const from = (table: string) => {
    const query = {
      select: (columns: string) => (asked.push([table, columns]), query),
      match: () => query,
      order: () => query,
      limit: async () => (TABLES[table] ? { data: TABLES[table], error: null } : { data: null, error: { message: `no access to ${table}` } }),
    }
    return query
  }
  return { from } as unknown as SupabaseClient
}

describe('interviews on a public page', () => {
  it('count the same people as the results page of the team', async () => {
    const { data } = await getPublicInterviewNumbers(database(), 'study')
    expect(data).toEqual({ participants: 5, completed: 2, times: [300_000, 420_000] })
  })

  it('never load what people said, who they are or the guide', async () => {
    const asked: Array<[string, string]> = []
    await getPublicInterviewNumbers(database(asked), 'study')
    expect(asked).toEqual([
      ['participants', 'id, status'],
      ['interview_sessions', 'id, participant_id, status, active_ms, interview_turns(count)'],
      ['participant_analysis_flags', 'id, participant_id, is_excluded'],
    ])
  })
})
