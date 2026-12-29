import type { StepConfig } from '@/lib/motia/types'
import type { ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { requireStudyViewer } from '../../../middlewares/permissions.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../lib/supabase/motia-client'
import { getGuide } from '../../../services/ai-interview/guide'
import { interviewModel } from '../../../services/ai-interview/model'

export const config = {
  name: 'GetInterviewGuide',
  description: 'Get the interview guide of an AI interview study',
  triggers: [{
    type: 'http',
    method: 'GET',
    path: '/api/studies/:studyId/interview-guide',
    middleware: [authMiddleware, requireStudyViewer('studyId'), errorHandlerMiddleware],
  }],
  enqueues: [],
  flows: ['study-content'],
} satisfies StepConfig

export const handler = async (req: ApiRequest) => {
  const guide = await getGuide(getMotiaSupabaseClient(), req.pathParams.studyId)
  // Without a model the interviewer still asks every question, but it can't follow up.
  return { status: 200, body: { data: { guide, hasModel: interviewModel().name !== null } } }
}
