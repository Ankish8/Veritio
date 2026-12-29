import type { SupabaseClient } from '@supabase/supabase-js'

/** The recordings of a study for the REST API and MCP. A webcam track belongs to its screen recording, so it is left out. */
export async function listStudyRecordings(
  supabase: SupabaseClient,
  studyId: string,
  { offset = 0, limit }: { offset?: number; limit: number }
) {
  const { data, error, count } = await supabase
    .from('recordings')
    .select('id, study_id, participant_id, status, duration_ms, created_at, transcripts(status)', { count: 'exact' })
    .eq('study_id', studyId)
    .eq('recording_type', 'primary')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  const recordings = (data ?? []).map(({ transcripts, ...recording }) => ({
    ...recording,
    has_transcript: transcripts.some(({ status }) => status === 'completed'),
  }))
  return { recordings, total: count, error }
}
