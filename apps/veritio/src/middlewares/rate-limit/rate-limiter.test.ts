// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Stand-in for ioredis. A command sent while the connection is down never
// settles, so a limiter that waits for Redis would hang these tests.
const redis = vi.hoisted(() => {
  const counts = new Map<string, number>()
  return {
    status: 'ready',
    counts,
    connect: vi.fn(async () => {}),
    defineCommand: vi.fn(),
    multi: vi.fn(() => ({})),
    // The library's increment script: [key, points, seconds, ...] -> [consumed, ttlMs]
    rlflxIncr: vi.fn(([key, points, seconds]: string[]) => {
      if (redis.status !== 'ready') return new Promise<never>(() => {})
      const consumed = (counts.get(key) ?? 0) + Number(points)
      counts.set(key, consumed)
      return Promise.resolve([consumed, Number(seconds) * 1000])
    }),
  }
})

vi.mock('../../lib/redis/client', () => ({
  getRedisClient: () => redis,
  isRedisConnected: () => redis.status === 'ready',
}))

import { RATE_LIMIT_CONFIG } from './config'
import { clearAllRateLimiters, consumeDistributedRateLimits, consumeRateLimit } from './rate-limiter'

const { points } = RATE_LIMIT_CONFIG['api-heavy']

describe('rate limiter', () => {
  beforeEach(() => {
    clearAllRateLimiters()
    redis.status = 'ready'
    redis.counts.clear()
    redis.rlflxIncr.mockClear()
  })

  it.each(['connecting', 'reconnecting', 'end'])(
    'enforces the limit in memory, without waiting, while Redis is %s',
    async (status) => {
      redis.status = status

      for (let used = 1; used <= points; used++) {
        await expect(consumeRateLimit('api-heavy', 'caller')).resolves.toMatchObject({
          remainingPoints: points - used,
        })
      }

      await expect(consumeRateLimit('api-heavy', 'caller')).rejects.toMatchObject({
        remainingPoints: 0,
        msBeforeNext: expect.any(Number),
      })
      await expect(consumeRateLimit('api-heavy', 'someone else')).resolves.toBeDefined()
      expect(redis.rlflxIncr).not.toHaveBeenCalled()
    }
  )

  it('still limits password guesses while Redis is down', async () => {
    redis.status = 'reconnecting'
    const guess = () =>
      consumeDistributedRateLimits([{ tier: 'public-results-password-ip', identifier: 'ip:203.0.113.7' }])

    for (let used = 1; used <= RATE_LIMIT_CONFIG['public-results-password-ip'].points; used++) {
      await expect(guess()).resolves.toEqual({ allowed: true })
    }

    await expect(guess()).resolves.toEqual({ allowed: false, retryAfterSeconds: expect.any(Number) })
  })

  it('counts in Redis while it is up, and goes back to it after an outage', async () => {
    const key = 'ratelimit:api-heavy:caller'

    await consumeRateLimit('api-heavy', 'caller')
    await consumeRateLimit('api-heavy', 'caller')
    expect(redis.counts.get(key)).toBe(2)

    redis.status = 'reconnecting'
    await consumeRateLimit('api-heavy', 'caller')
    expect(redis.counts.get(key)).toBe(2)

    redis.status = 'ready'
    await expect(consumeRateLimit('api-heavy', 'caller')).resolves.toMatchObject({ consumedPoints: 3 })
    expect(redis.counts.get(key)).toBe(3)
  })
})
