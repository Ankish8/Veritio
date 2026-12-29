import type { StepConfig } from '@/lib/motia/types'
import { z } from 'zod'
import type { ApiHandlerContext, ApiRequest } from '../../../../lib/motia/types'
import { errorHandlerMiddleware } from '../../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../../lib/supabase/motia-client'
import { getClientIP } from '../../../../lib/utils/visitor-hash'
import { InterviewError, reply } from '../../../../services/ai-interview/errors'
import { limitSteps } from '../../../../services/ai-interview/limits'
import { requireParticipant } from '../../../../services/ai-interview/participant'
import { reportCompletion } from '../../../../services/ai-interview/completion'
import { interviewStepSchema } from '../../../../services/ai-interview/schemas'
import { findInterview, takeStep } from '../../../../services/ai-interview/session'

const bodySchema = interviewStepSchema.extend({ sessionToken: z.string().min(1) })

export const config = {
  name: 'TakeInterviewStep',
  description: 'Answer, skip, repeat or end in an AI interview (public endpoint)',
  triggers: [{
    type: 'http',
    method: 'POST',
    path: '/api/participate/:shareCode/interview/steps',
    middleware: [errorHandlerMiddleware],
    bodySchema: bodySchema as any,
  }],
  enqueues: ['response-submitted'],
  flows: ['participation'],
} satisfies StepConfig

export const handler = (req: ApiRequest, context: ApiHandlerContext) =>
  reply(async () => {
    const { sessionToken, ...step } = bodySchema.parse(req.body)
    const supabase = getMotiaSupabaseClient()
    const { studyId, participantId, shareCode } = await requireParticipant(supabase, req, sessionToken)

    const session = await findInterview(supabase, studyId, { participantId })
    if (!session) throw new InterviewError('not_found')
    await limitSteps(session, step.revision)

    const { view, completed } = await takeStep(supabase, session, step, context.logger)
    if (completed) reportCompletion(supabase, completed, { shareCode, ipAddress: getClientIP(req.headers) }, context)
    return { status: 200, body: { data: view } }
  })
