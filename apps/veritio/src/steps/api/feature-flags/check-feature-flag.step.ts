import type { StepConfig } from '@/lib/motia/types'
import type { ApiHandlerContext, ApiRequest } from '../../../lib/motia/types'
import { authMiddleware } from '../../../middlewares/auth.middleware'
import { errorHandlerMiddleware } from '../../../middlewares/error-handler.middleware'
import { isFeatureEnabledFor } from '../../../services/feature-flag-service'

export const config = {
  name: 'CheckFeatureFlag',
  description: 'Check if a feature flag is enabled for the signed-in user',
  triggers: [{
    type: 'http',
    method: 'GET',
    path: '/api/feature-flags/:key',
    middleware: [authMiddleware, errorHandlerMiddleware],
  }],
  enqueues: [],
  flows: ['feature-flags'],
} satisfies StepConfig

export const handler = async (req: ApiRequest, { logger }: ApiHandlerContext) => {
  const key = req.pathParams.key as string

  if (!key) {
    return {
      status: 400,
      body: { error: 'Missing feature flag key' },
    }
  }

  const enabled = await isFeatureEnabledFor(key, req.headers['x-user-id'] as string, logger)

  return {
    status: 200,
    body: { key, enabled },
  }
}
