import type { StepConfig } from '@/lib/motia/types'
import { z } from 'zod'
import type { ApiHandlerContext, ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { requireStudyManager } from '../../../middlewares/permissions.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { getMotiaSupabaseClient } from '../../../lib/supabase/motia-client'
import { classifyError } from '../../../lib/api/classify-error'
import { createStudyDuplicateShell } from '../../../services/study-duplication/duplicate-content'

export const config = {
  name: 'DuplicateStudy',
  description: 'Duplicate a study (triggers async duplication of all content)',
  triggers: [
    {
      type: 'http',
      method: 'POST',
      path: '/api/studies/:studyId/duplicate',
      middleware: [authMiddleware, requireStudyManager('studyId'), errorHandlerMiddleware],
    },
  ],
  enqueues: ['study-duplication-requested'],
  flows: ['study-management'],
} satisfies StepConfig

const paramsSchema = z.object({
  studyId: z.string().uuid(),
})

const bodySchema = z
  .object({
    title: z.string().min(1).max(255).optional(),
  })
  .optional()

export const handler = async (req: ApiRequest, { logger, enqueue }: ApiHandlerContext) => {
  const params = paramsSchema.parse(req.pathParams)
  const body = bodySchema.parse(req.body || {})
  const supabase = getMotiaSupabaseClient()

  const newStudy = await createStudyDuplicateShell(supabase, params.studyId, body?.title).catch((error: Error) => error)
  if (newStudy instanceof Error) {
    return classifyError(newStudy, logger, 'Duplicate study', { fallbackMessage: 'Failed to create duplicate study' })
  }

  enqueue({
    topic: 'study-duplication-requested',
    data: {
      originalStudyId: params.studyId,
      newStudyId: newStudy.id,
      userId: newStudy.user_id,
    },
  }).catch(() => {})

  return {
    status: 202, // Accepted - duplication in progress
    body: {
      data: newStudy,
      message: 'Study duplication started. Content will be copied in the background.',
    },
  }
}
