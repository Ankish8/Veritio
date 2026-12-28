// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'

type RetryStrategy = (times: number) => number | void | null

// Stand-in for ioredis. Like the real client, it asks retryStrategy what to do
// after every failed connection attempt and gives up unless it gets a number.
const { FakeRedis } = vi.hoisted(() => {
  class FakeRedis {
    private failedAttempts = 0

    constructor(
      _connection: unknown,
      private readonly options: { retryStrategy: RetryStrategy }
    ) {}

    on() {
      return this
    }

    failConnectionAttempts(count: number) {
      return Array.from({ length: count }, () => this.options.retryStrategy(++this.failedAttempts))
    }
  }
  return { FakeRedis }
})

vi.mock('ioredis', () => ({ default: FakeRedis }))

async function createClient() {
  const { getRedisClient } = await import('./client')
  return getRedisClient() as unknown as InstanceType<typeof FakeRedis>
}

describe('Redis client during an outage', () => {
  let exit: MockInstance<typeof process.exit>

  beforeEach(() => {
    vi.resetModules() // the client is a module-level singleton
    exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as unknown as typeof process.exit)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('never exits inside Next.js and keeps retrying at most 2 seconds apart', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
    const client = await createClient()

    const delays = client.failConnectionAttempts(200)

    expect(exit).not.toHaveBeenCalled()
    expect(delays[0]).toBe(50)
    expect(delays.every((delay) => typeof delay === 'number' && delay <= 2000)).toBe(true)
    expect(delays.at(-1)).toBe(2000)
  })

  it('still exits in the backend once 20 attempts have failed', async () => {
    vi.stubEnv('NEXT_RUNTIME', undefined)
    const client = await createClient()

    client.failConnectionAttempts(20)
    expect(exit).not.toHaveBeenCalled()

    client.failConnectionAttempts(1)
    expect(exit).toHaveBeenCalledExactlyOnceWith(1)
  })
})
