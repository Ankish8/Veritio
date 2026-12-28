/** What a public page may know about interviews: how many there were and how long they took. What people said is not even loaded. */

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadAll } from './ai-interview-overview'
import type { ServiceResult } from './types'

export interface PublicInterviewNumbers {
  participants: number
  completed: number
  /** How long each completed interview took, without breaks. */
  times: number[]
}

export async function getPublicInterviewNumbers(supabase: SupabaseClient, studyId: string): Promise<ServiceResult<PublicInterviewNumbers>> {
  const all = <T>(table: string, columns: string) =>
    loadAll<T>((from, to) => supabase.from(table).select(columns).eq('study_id', studyId).order('id').range(from, to))

  try {
    const [participants, sessions, flags] = await Promise.all([
      all<Participant>('participants', 'id, status'),
      all<Session>('interview_sessions', 'participant_id, active_ms'),
      all<Flag>('participant_analysis_flags', 'participant_id, is_excluded'),
    ])
    return { data: publicNumbers(participants, sessions, flags), error: null }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error : new Error('Could not load the interviews') }
  }
}

type Participant = { id: string; status: string | null }
/** Without a participant, someone from the team was trying it out. */
type Session = { participant_id: string | null; active_ms: number }
type Flag = { participant_id: string; is_excluded: boolean | null }

/** The same people count as on the results page of the team. */
export function publicNumbers(participants: readonly Participant[], sessions: readonly Session[], flags: readonly Flag[]): PublicInterviewNumbers {
  const excluded = new Set(flags.filter(({ is_excluded }) => is_excluded).map(({ participant_id }) => participant_id))
  const counted = participants.filter(({ id }) => !excluded.has(id))
  const completed = new Set(counted.filter(({ status }) => status === 'completed').map(({ id }) => id))
  return {
    participants: counted.length,
    completed: completed.size,
    times: sessions.flatMap(({ participant_id, active_ms }) => (participant_id && completed.has(participant_id) ? [active_ms] : [])),
  }
}
