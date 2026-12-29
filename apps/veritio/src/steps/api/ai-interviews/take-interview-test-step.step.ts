import type { StepConfig } from '@/lib/motia/types'
import { z } from 'zod'
import type { ApiHandlerContext, ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { requireStudyViewer } from '../../../middlewares/permissions.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../lib/supabase/motia-client'
import { InterviewError, reply } from '../../../services/ai-interview/errors'
import { limitSteps } from '../../../services/ai-interview/limits'
import { interviewStepSchema } from '../../../services/ai-interview/schemas'
import { findInterview, takeStep } from '../../../services/ai-interview/session'

const paramsSchema = z.object({ studyId: z.string().uuid(), interviewId: z.string().uuid() })

export const config = {
  name: 'TakeInterviewTestStep',
  description: 'Answer, skip, repeat or end in an interview that someone is trying out',
  triggers: [{
    type: 'http',
    method: 'POST',
    path: '/api/studies/:studyId/interview-tests/:interviewId/steps',
    middleware: [authMiddleware, requireStudyViewer('studyId'), errorHandlerMiddleware],
    bodySchema: interviewStepSchema as any,
  }],
  enqueues: [],
  flows: ['ai-interviews'],
} satisfies StepConfig

export const handler = (req: ApiRequest, { logger }: ApiHandlerContext) =>
  reply(async () => {
    const { studyId, interviewId } = paramsSchema.parse(req.pathParams)
    const step = interviewStepSchema.parse(req.body)
    const supabase = getMotiaSupabaseClient()
    const session = await findInterview(supabase, studyId, { testedBy: req.headers['x-user-id'] as string, interviewId })
    if (!session) throw new InterviewError('not_found')
    await limitSteps(session, step.revision)
    const { view } = await takeStep(supabase, session, step, logger)
    return { status: 200, body: { data: view } }
  })
