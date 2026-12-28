/** Talks to any AI model that offers an OpenAI-compatible chat API. */

import type { ModelCall, ModelMessage } from './types'

export interface ModelSettings {
  /** Up to and including the version, for example https://host/compatible-mode/v1 */
  baseUrl: string
  apiKey: string
  model: string
  /** For the whole call, a retry included. */
  timeoutMs?: number
  /** Called after every answered request, to count tokens and time. */
  onUsage?: (usage: ModelUsage) => void
}

export interface ModelUsage {
  inputTokens: number
  outputTokens: number
  ms: number
}

const DEFAULT_TIMEOUT_MS = 8_000
const RETRY_AFTER_MS = 300

/** Null when no model is set up. */
export function modelSettingsFromEnv(env: Record<string, string | undefined>): ModelSettings | null {
  const baseUrl = env.INTERVIEW_AI_BASE_URL
  const apiKey = env.INTERVIEW_AI_API_KEY
  const model = env.INTERVIEW_AI_MODEL
  return baseUrl && apiKey && model ? { baseUrl, apiKey, model } : null
}

export function createModelCall(settings: ModelSettings): ModelCall {
  return async (messages) => {
    const signal = AbortSignal.timeout(settings.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    const startedAt = Date.now()
    let response = await post(settings, messages, signal)
    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel()
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS))
      response = await post(settings, messages, signal)
    }
    // The body can quote the interview, so it stays out of the error.
    if (!response.ok) throw new Error(`The AI model answered with status ${response.status}`)

    const reply = (await response.json()) as ChatReply
    settings.onUsage?.({
      inputTokens: reply.usage?.prompt_tokens ?? 0,
      outputTokens: reply.usage?.completion_tokens ?? 0,
      ms: Date.now() - startedAt,
    })
    return reply.choices?.[0]?.message?.content ?? ''
  }
}

interface ChatReply {
  choices?: Array<{ message?: { content?: string | null } }>
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

function post({ baseUrl, apiKey, model }: ModelSettings, messages: ModelMessage[], signal: AbortSignal): Promise<Response> {
  return fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      response_format: { type: 'json_object' },
      // Qwen thinks before it answers unless told not to. Too slow for a conversation.
      ...(/^qwen/i.test(model) ? { enable_thinking: false } : {}),
    }),
    signal,
  })
}
