import type { StepConfig } from '@/lib/motia/types'
import { z } from 'zod'
import { guideDraftSchema } from '@veritio/interview-engine'
import type { ApiHandlerContext, ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { requireStudyEditor } from '../../../middlewares/permissions.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../lib/supabase/motia-client'
import { saveGuide } from '../../../services/ai-interview/guide'

const bodySchema = z.object({ guide: guideDraftSchema })

export const config = {
  name: 'SaveInterviewGuide',
  description: 'Save the interview guide of an AI interview study, finished or not',
  triggers: [{
    type: 'http',
    method: 'PUT',
    path: '/api/studies/:studyId/interview-guide',
    middleware: [authMiddleware, requireStudyEditor('studyId'), errorHandlerMiddleware],
    bodySchema: bodySchema as any,
  }],
  enqueues: ['study-updated'],
  flows: ['study-content'],
} satisfies StepConfig

export const handler = async (req: ApiRequest, { enqueue }: ApiHandlerContext) => {
  const { studyId } = req.pathParams
  const { guide } = bodySchema.parse(req.body)
  await saveGuide(getMotiaSupabaseClient(), studyId, guide)

  // Participants see the length and the language before they start.
  enqueue({
    topic: 'study-updated',
    data: { resourceType: 'study', resourceId: studyId, action: 'update', userId: req.headers['x-user-id'] as string, studyId },
  }).catch(() => {})

  return { status: 200, body: { data: { guide } } }
}
