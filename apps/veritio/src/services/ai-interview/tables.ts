import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@veritio/study-types'

export type Supabase = SupabaseClient<Database>

type InterviewTable = 'interview_guides' | 'interview_sessions' | 'interview_turns'

/** The generated database types don't know these tables yet. */
export function interviewTable(supabase: Supabase, table: InterviewTable) {
  return (supabase as SupabaseClient).from(table)
}

export function interviewRpc(supabase: Supabase, name: 'start_interview' | 'record_interview_step', args: Record<string, unknown>) {
  return (supabase as SupabaseClient).rpc(name, args)
}
