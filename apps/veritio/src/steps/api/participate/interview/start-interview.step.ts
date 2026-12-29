import type { StepConfig } from '@/lib/motia/types'
import { z } from 'zod'
import type { ApiHandlerContext, ApiRequest } from '../../../../lib/motia/types'
import { errorHandlerMiddleware } from '../../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../../lib/supabase/motia-client'
import { getClientIP } from '../../../../lib/utils/visitor-hash'
import { requireInterviewStudy } from '../../../../services/ai-interview/access'
import { InterviewError, reply } from '../../../../services/ai-interview/errors'
import { limitStarts } from '../../../../services/ai-interview/limits'
import { requireParticipant } from '../../../../services/ai-interview/participant'
import { reportCompletion } from '../../../../services/ai-interview/completion'
import { findInterview, newInterview, resumeInterview } from '../../../../services/ai-interview/session'

/** Far more than anyone tells about themselves. It is loaded again with every step. */
const MAX_DETAILS = 20_000

const bodySchema = z.object({
  sessionToken: z.string().min(1),
  /** Which start screen they agreed to. */
  consentVersion: z.string().min(1).max(40),
  demographicData: z.record(z.string(), z.unknown()).refine((data) => JSON.stringify(data).length <= MAX_DETAILS, 'Too long').nullish(),
  cookieId: z.string().max(200).nullish(),
  fingerprintHash: z.string().max(200).nullish(),
  fingerprintConfidence: z.number().nullish(),
})

export const config = {
  name: 'StartInterview',
  description: 'Start an AI interview, or carry on with it after a reload or a break (public endpoint)',
  triggers: [{
    type: 'http',
    method: 'POST',
    path: '/api/participate/:shareCode/interview',
    middleware: [errorHandlerMiddleware],
    bodySchema: bodySchema as any,
  }],
  enqueues: ['response-submitted'],
  flows: ['participation'],
} satisfies StepConfig

export const handler = (req: ApiRequest, context: ApiHandlerContext) =>
  reply(async () => {
    const { sessionToken, consentVersion, ...details } = bodySchema.parse(req.body)
    const supabase = getMotiaSupabaseClient()
    const { studyId, participantId, shareCode } = await requireParticipant(supabase, req, sessionToken)

    const existing = await findInterview(supabase, studyId, { participantId })
    if (existing) {
      const { view, completed } = await resumeInterview(supabase, existing, context.logger)
      if (completed) reportCompletion(supabase, completed, { shareCode, ipAddress: getClientIP(req.headers) }, context)
      return { status: 200, body: { data: view } }
    }

    const { isOpen } = await requireInterviewStudy(supabase, studyId)
    // They may have opened the study before it was paused.
    if (!isOpen) throw new InterviewError('not_available')
    await limitStarts(studyId, getClientIP(req.headers))
    return { status: 201, body: { data: await newInterview(supabase, studyId, { participantId }, consentVersion, details) } }
  })
