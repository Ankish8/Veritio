import type { StepConfig } from '@/lib/motia/types'
import type { ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { requireStudyViewer } from '../../../middlewares/permissions.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../lib/supabase/motia-client'
import { requireInterviewStudy } from '../../../services/ai-interview/access'
import { reply } from '../../../services/ai-interview/errors'
import { limitTests } from '../../../services/ai-interview/limits'
import { newInterview } from '../../../services/ai-interview/session'

export const config = {
  name: 'StartInterviewTest',
  description: 'Try out an interview. Kept apart from what participants say.',
  triggers: [{
    type: 'http',
    method: 'POST',
    path: '/api/studies/:studyId/interview-tests',
    middleware: [authMiddleware, requireStudyViewer('studyId'), errorHandlerMiddleware],
  }],
  enqueues: [],
  flows: ['ai-interviews'],
} satisfies StepConfig

export const handler = (req: ApiRequest) =>
  reply(async () => {
    const { studyId } = req.pathParams
    const userId = req.headers['x-user-id'] as string
    const supabase = getMotiaSupabaseClient()
    await requireInterviewStudy(supabase, studyId)
    await limitTests(userId)
    return { status: 201, body: { data: await newInterview(supabase, studyId, { testedBy: userId }, null, {}) } }
  })
