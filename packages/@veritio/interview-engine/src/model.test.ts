// @vitest-environment node

import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { createModelCall, modelSettingsFromEnv, type ModelSettings, type ModelUsage } from './model'

let server: Server | undefined
afterEach(() => server?.close())

interface Seen {
  url: string | undefined
  authorization: string | undefined
  body: Record<string, unknown>
}

/** A local stand-in for the AI provider. Answers each request with the next reply. */
async function provider(...replies: Array<{ status?: number; body?: object; delayMs?: number }>) {
  const seen: Seen[] = []
  server = createServer(async (request, response) => {
    const { status = 200, body = {}, delayMs = 0 } = replies[seen.length] ?? {}
    seen.push({ url: request.url, authorization: request.headers.authorization, body: JSON.parse(await textOf(request)) })
    setTimeout(() => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body)), delayMs)
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve))
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`
  const call = (over: Partial<ModelSettings> = {}) =>
    createModelCall({ baseUrl, apiKey: 'secret-key', model: 'qwen3.8-flash', ...over })([{ role: 'user', content: 'JSON please' }])
  return { seen, call }
}

async function textOf(request: IncomingMessage): Promise<string> {
  let text = ''
  for await (const chunk of request) text += chunk
  return text
}

const answer = (content: string | null) => ({ body: { choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 40 } } })

describe('createModelCall', () => {
  it('asks for JSON without thinking, and returns the text', async () => {
    const { seen, call } = await provider(answer('{"status":"complete"}'))
    const usage: ModelUsage[] = []
    expect(await call({ onUsage: (used) => usage.push(used) })).toBe('{"status":"complete"}')
    expect(seen[0]).toMatchObject({
      url: '/v1/chat/completions',
      authorization: 'Bearer secret-key',
      body: { model: 'qwen3.8-flash', enable_thinking: false, response_format: { type: 'json_object' } },
    })
    expect(usage).toEqual([{ inputTokens: 900, outputTokens: 40, ms: expect.any(Number) }])
  })

  it('leaves the Qwen setting out for other models', async () => {
    const { seen, call } = await provider(answer('{}'))
    await call({ model: 'deepseek-v4.1-flash' })
    expect(seen[0].body).not.toHaveProperty('enable_thinking')
  })

  it('tries once more when the provider is busy', async () => {
    const { seen, call } = await provider({ status: 429 }, answer('{"ok":1}'))
    expect(await call()).toBe('{"ok":1}')
    expect(seen).toHaveLength(2)
  })

  it('gives up after the second failure, without quoting the reply', async () => {
    const { seen, call } = await provider({ status: 503 }, { status: 503, body: { error: 'private words' } })
    await expect(call()).rejects.toThrow('The AI model answered with status 503')
    expect(seen).toHaveLength(2)
  })

  it('does not repeat a request the provider refuses', async () => {
    const { seen, call } = await provider({ status: 401 })
    await expect(call()).rejects.toThrow('401')
    expect(seen).toHaveLength(1)
  })

  it('stops waiting after the time limit', async () => {
    const { call } = await provider({ ...answer('{}'), delayMs: 500 })
    await expect(call({ timeoutMs: 50 })).rejects.toThrow()
  })

  it('returns an empty text when the reply has none', async () => {
    const { call } = await provider(answer(null))
    expect(await call()).toBe('')
  })
})

describe('modelSettingsFromEnv', () => {
  it('needs all three settings', () => {
    const env = { INTERVIEW_AI_BASE_URL: 'https://x/v1', INTERVIEW_AI_API_KEY: 'k', INTERVIEW_AI_MODEL: 'm' }
    expect(modelSettingsFromEnv(env)).toEqual({ baseUrl: 'https://x/v1', apiKey: 'k', model: 'm' })
    expect(modelSettingsFromEnv({ ...env, INTERVIEW_AI_API_KEY: '' })).toBeNull()
  })
})
