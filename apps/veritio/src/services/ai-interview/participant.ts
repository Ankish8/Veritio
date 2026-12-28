import { z } from 'zod'
import type { ApiRequest } from '../../lib/motia/types'
import { verifyParticipantSession } from '../participant/submissions/verification'
import { InterviewError } from './errors'
import type { Supabase } from './tables'

const paramsSchema = z.object({ shareCode: z.string().min(1).regex(/^[a-zA-Z0-9_-]+$/) })

/** The session has to belong to this very study. A finished participant may still look at how their interview ended. */
export async function requireParticipant(
  supabase: Supabase,
  req: ApiRequest,
  sessionToken: string
): Promise<{ studyId: string; participantId: string; shareCode: string }> {
  const { shareCode } = paramsSchema.parse(req.pathParams)
  const { study, participant } = await verifyParticipantSession(supabase, shareCode, sessionToken, 'ai_interview', { allowCompleted: true })
  if (!study || !participant) throw new InterviewError('no_session')
  return { studyId: study.id, participantId: participant.id, shareCode }
}
