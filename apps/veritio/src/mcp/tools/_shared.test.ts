import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InterviewError } from '../../services/ai-interview/errors'

const { requireLaunchableInterview } = vi.hoisted(() => ({ requireLaunchableInterview: vi.fn() }))
vi.mock('../../services/ai-interview/guide', () => ({ requireLaunchableInterview }))

import { assertInterviewCanLaunch } from './_shared'

const study = (type: string) =>
  ({ from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { study_type: type }, error: null }) }) }) }) }) as never

describe('launching an AI interview over the API and MCP', () => {
  beforeEach(() => void requireLaunchableInterview.mockReset().mockResolvedValue(undefined))

  it('works with a finished guide', async () => {
    await expect(assertInterviewCanLaunch(study('ai_interview'), 's1')).resolves.toBeUndefined()
  })

  it('says what is missing in the guide', async () => {
    requireLaunchableInterview.mockRejectedValue(new InterviewError('not_ready', 'The interview guide is not finished. Say what you want to learn.'))
    await expect(assertInterviewCanLaunch(study('ai_interview'), 's1')).rejects.toMatchObject({
      code: 'conflict',
      message: 'The interview guide is not finished. Say what you want to learn.',
    })
  })

  it('is refused when the owner may not use interviews', async () => {
    requireLaunchableInterview.mockRejectedValue(new InterviewError('not_available'))
    await expect(assertInterviewCanLaunch(study('ai_interview'), 's1')).rejects.toMatchObject({
      code: 'permission_denied',
      message: 'AI interviews are not available for this account.',
      httpStatus: 403,
    })
  })

  it('leaves the other study types alone', async () => {
    await expect(assertInterviewCanLaunch(study('card_sort'), 's1')).resolves.toBeUndefined()
    expect(requireLaunchableInterview).not.toHaveBeenCalled()
  })
})
