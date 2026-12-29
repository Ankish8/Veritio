import type { StepConfig } from '@/lib/motia/types'
import { interviewGuideSchema } from '@veritio/interview-engine'
import type { ApiHandlerContext, ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { requireStudyEditor } from '../../../middlewares/permissions.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../lib/supabase/motia-client'
import { requireInterviewStudy } from '../../../services/ai-interview/access'
import { reply } from '../../../services/ai-interview/errors'
import { limitDrafts } from '../../../services/ai-interview/limits'
import { writeQuestions } from '../../../services/ai-interview/write-questions'

const bodySchema = interviewGuideSchema.innerType().pick({ goal: true, language: true, minutes: true })

export const config = {
  name: 'DraftInterviewQuestions',
  description: 'Let AI suggest interview questions for a goal. Nothing is saved.',
  triggers: [{
    type: 'http',
    method: 'POST',
    path: '/api/studies/:studyId/interview-guide/draft',
    middleware: [authMiddleware, requireStudyEditor('studyId'), errorHandlerMiddleware],
    bodySchema: bodySchema as any,
  }],
  enqueues: [],
  flows: ['ai-interviews'],
} satisfies StepConfig

export const handler = (req: ApiRequest, { logger }: ApiHandlerContext) =>
  reply(async () => {
    const brief = bodySchema.parse(req.body)
    await requireInterviewStudy(getMotiaSupabaseClient(), req.pathParams.studyId)
    await limitDrafts(req.headers['x-user-id'] as string)
    return { status: 200, body: { data: { questions: await writeQuestions(brief, logger) } } }
  })
