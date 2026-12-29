import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@veritio/study-types'
import { storableText } from '../../lib/ai-interview/storable-text'

export type Supabase = SupabaseClient<Database>

type InterviewTable = 'interview_guides' | 'interview_sessions' | 'interview_turns'

/** The generated database types don't know these tables yet. */
export function interviewTable(supabase: Supabase, table: InterviewTable) {
  return (supabase as SupabaseClient).from(table)
}

/** A query for rows that have an `id`, without an order or a limit. */
interface RowQuery {
  gt: (column: 'id', value: string) => RowQuery
  order: (column: 'id') => RowQuery
  limit: (count: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
}

/** The most rows one reply can hold. */
const PAGE_SIZE = 1000

/**
 * Every row, not just the first page. Goes on after the last id: with an offset, a row that is added or
 * deleted meanwhile shifts the others, so some come twice and some never.
 */
export async function loadAll<Row extends { id: string }>(query: () => RowQuery): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const last = rows.at(-1)
    const { data, error } = await (last ? query().gt('id', last.id) : query()).order('id').limit(PAGE_SIZE)
    // Half a transcript would be worse than an error.
    if (error || !data) throw new Error(`Could not load the interviews: ${error?.message ?? 'no reply'}`)
    rows.push(...(data as Row[]))
    if (data.length < PAGE_SIZE) return rows
  }
}

/** The same value with texts that the database can keep. One bad character anywhere, and it would refuse all of it. */
export function storable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_, part) => (typeof part === 'string' ? storableText(part) : part))
}

export function interviewRpc(supabase: Supabase, name: 'start_interview' | 'record_interview_step', args: Record<string, unknown>) {
  return (supabase as SupabaseClient).rpc(name, storable(args))
}
