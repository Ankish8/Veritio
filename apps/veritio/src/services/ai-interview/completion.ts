import type { ApiHandlerContext, ApiRequest } from '../../lib/motia/types'
import { getPostHogClient } from '../../lib/posthog'
import { getClientIP } from '../../lib/utils/visitor-hash'
import { storeFingerprint } from '../response-prevention-service'
import type { InterviewSession } from './session'
import type { Supabase } from './tables'

/** The same follow-up work as when any other study is submitted. Nobody has to wait for it. */
export function reportCompletion(
  supabase: Supabase,
  { study_id: studyId, participant_id: participantId, details, state }: InterviewSession,
  shareCode: string,
  req: ApiRequest,
  { enqueue, logger }: ApiHandlerContext
): void {
  if (!participantId) return

  const { cookieId, fingerprintHash, fingerprintConfidence } = details
  void storeFingerprint(supabase, studyId, participantId, { cookieId, fingerprintHash, fingerprintConfidence, ipAddress: getClientIP(req.headers) })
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
