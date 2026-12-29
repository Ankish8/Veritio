import type { ApiHandlerContext } from '../../lib/motia/types'
import { getPostHogClient } from '../../lib/posthog'
import { storeFingerprint } from '../response-prevention-service'
import { completeIfEnded, SESSION_COLUMNS, turnsOf, type InterviewSession } from './session'
import { interviewTable, type Supabase } from './tables'

type Context = Pick<ApiHandlerContext, 'enqueue' | 'logger'>

/** The same follow-up work as when any other study is submitted. Nobody has to wait for it. */
export function reportCompletion(
  supabase: Supabase,
  { study_id: studyId, participant_id: participantId, details, state }: InterviewSession,
  { shareCode, ipAddress }: { shareCode: string; ipAddress: string | null },
  { enqueue, logger }: Context
): void {
  if (!participantId) return

  const { cookieId, fingerprintHash, fingerprintConfidence } = details
  void storeFingerprint(supabase, studyId, participantId, { cookieId, fingerprintHash, fingerprintConfidence, ipAddress })
    .then(({ success, error }) => {
      if (!success) logger.warn('Failed to store fingerprint', { error: error?.message })
    })
    .catch((error: Error) => logger.warn('Failed to store fingerprint', { error: error.message }))

  getPostHogClient()?.capture({
    distinctId: participantId,
    event: 'ai interview completed',
    properties: { study_id: studyId, share_code: shareCode, end_reason: state.endReason, $process_person_profile: false },
  })

  enqueue({
    topic: 'response-submitted',
    data: { studyId, participantId, studyType: 'ai_interview', shareCode },
  }).catch(() => {})
}

/**
 * Completes people whose last step was saved, but who were not completed with it: the server stopped, or the
 * database failed. Usually they have closed the page by then, so nobody asks again.
 */
export async function completeLeftovers(supabase: Supabase, endedBefore: string, context: Context): Promise<void> {
  const { data, error } = await interviewTable(supabase, 'interview_sessions')
    .select(`${SESSION_COLUMNS}, studies!inner(share_code), participants!inner(status)`)
    .eq('status', 'ended')
    .lt('ended_at', endedBefore)
    .eq('participants.status', 'in_progress')
  if (error) throw new Error(`Could not load ended interviews: ${error.message}`)

  for (const row of data as unknown as Array<InterviewSession & { studies: { share_code: string } }>) {
    try {
      const completed = await completeIfEnded(supabase, row, await turnsOf(supabase, row.id), context.logger)
      if (completed) reportCompletion(supabase, completed, { shareCode: row.studies.share_code, ipAddress: null }, context)
    } catch (failure) {
      context.logger.error('Could not complete an ended interview', { interviewId: row.id, error: (failure as Error).message })
    }
  }
}
