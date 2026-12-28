import { beforeEach, describe, expect, it, vi } from 'vitest'

const consume = vi.hoisted(() => vi.fn())
vi.mock('../../middlewares/rate-limit', () => ({ consumeDistributedRateLimits: consume }))

import { limitStarts, limitSteps } from './limits'

const tiers = () => consume.mock.calls.map(([checks]) => checks.map(({ tier }: { tier: string }) => tier))

describe('limits of interviews', () => {
  beforeEach(() => consume.mockReset().mockResolvedValue({ allowed: true }))

  it('counts the same step apart, because each copy asks the AI model', async () => {
    await limitSteps({ id: 'i1', revision: 4 }, 4)
    expect(consume).toHaveBeenCalledWith([
      { tier: 'interview-step', identifier: 'interview:step:i1' },
      { tier: 'interview-same-step', identifier: 'interview:step:i1:4' },
    ])
  })

  it('does not count a step that was already taken, because it costs nothing', async () => {
    await limitSteps({ id: 'i1', revision: 5 }, 4)
    expect(tiers()).toEqual([['interview-step']])
  })

  it('still limits a study when the address is not known', async () => {
    await limitStarts('s1', null)
    expect(tiers()).toEqual([['interview-start-study']])
  })

  it('says so when it is too much', async () => {
    consume.mockResolvedValue({ allowed: false })
    await expect(limitSteps({ id: 'i1', revision: 4 }, 4)).rejects.toMatchObject({ code: 'too_many' })
  })
})
