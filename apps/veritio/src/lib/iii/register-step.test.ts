import type { IIIClient } from 'iii-sdk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { StepConfig } from '../motia/types'
import { registerStep, type StepModule } from './register-step'

type HttpFunction = (req: Record<string, unknown>) => Promise<{ status_code: number; body: unknown }>

/** Registers one HTTP step and returns the function the engine would call. */
function register(handler: StepModule['handler'], trigger: Record<string, unknown> = {}): HttpFunction {
  const registerFunction = vi.fn()
  const client = { registerFunction, registerTrigger: vi.fn(), trigger: vi.fn() } as unknown as IIIClient
  const config = {
    name: 'Test',
    triggers: [{ type: 'http', method: 'POST', path: '/api/test', ...trigger }],
    enqueues: [],
    flows: [],
  } as unknown as StepConfig
  registerStep(client, 'steps::api/test', { config, handler })
  return registerFunction.mock.calls[0][1]
}

const tooMany = { responses: Array(25_000).fill({}) }

describe('HTTP steps', () => {
  let logged: string[]

  beforeEach(() => {
    logged = []
    vi.spyOn(console, 'error').mockImplementation((line: string) => void logged.push(line))
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('refuses a body with too many values before middleware and handler', async () => {
    const handler = vi.fn()
    const middleware = vi.fn((_req, _ctx, next) => next())
    const call = register(handler, { middleware: [middleware] })

    for (const body of [tooMany, JSON.stringify(tooMany)]) {
      expect(await call({ body })).toEqual({ status_code: 413, body: { error: 'Request too large' } })
    }
    expect(middleware).not.toHaveBeenCalled()
    expect(handler).not.toHaveBeenCalled()
    expect(logged[0]).toContain('too many values')
  })

  it('lets an endpoint accept more', async () => {
    const handler = vi.fn(() => ({ status: 200, body: { ok: true } }))
    const call = register(handler, { maxBodyValues: 500_000 })

    expect(await call({ body: tooMany })).toMatchObject({ status_code: 200, body: { ok: true } })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('passes ordinary requests on unchanged', async () => {
    const handler = vi.fn((_req: unknown) => ({ status: 200, body: null }))
    const call = register(handler)
    const body = { sessionToken: 'x', responses: [{ taskId: 'a' }] }

    await call({ body })
    await call({})
    expect(handler.mock.calls.map(([req]) => (req as { body: unknown }).body)).toEqual([body, undefined])
  })

  it('keeps the log short when a handler lets a long validation error through', async () => {
    const call = register(() => z.array(z.string()).parse(Array(5_000).fill(0)))

    expect(await call({ body: {} })).toMatchObject({ status_code: 500, body: { error: 'internal server error' } })
    expect(logged).toHaveLength(1)
    expect(logged[0].length).toBeLessThan(3_000)
  })
})
