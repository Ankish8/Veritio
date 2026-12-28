import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { errorHandlerMiddleware } from './error-handler.middleware'

const run = async (data: unknown[]) => {
  const warn = vi.fn()
  const reply = await errorHandlerMiddleware({}, { logger: { warn } }, async () => z.array(z.string()).parse(data))
  return { reply, logged: warn.mock.calls[0]?.[1] }
}

describe('errorHandlerMiddleware', () => {
  it('names every problem in an ordinary request', async () => {
    const { reply } = await run(['a', 1, 'b', 2])
    expect(reply).toEqual({
      status: 400,
      body: {
        error: 'Validation failed',
        details: [
          { path: '1', message: 'Expected string, received number', code: 'invalid_type' },
          { path: '3', message: 'Expected string, received number', code: 'invalid_type' },
        ],
      },
    })
  })

  it('lists only the first problems of a huge list, in the reply and in the log', async () => {
    const { reply, logged } = await run(Array(10_000).fill(0))
    expect(reply.body.details).toHaveLength(50)
    expect(logged.errors).toHaveLength(50)
    expect(logged.total).toBe(10_000)
  })
})
