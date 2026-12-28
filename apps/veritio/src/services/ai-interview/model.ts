import { createModelCall, modelSettingsFromEnv, type ModelCall } from '@veritio/interview-engine'

export interface InterviewModel {
  /** Null when no model is set up. The interviewer then asks every question without following up. */
  name: string | null
  complete: ModelCall
  usage: { inputTokens: number; outputTokens: number }
}

/** One per request, because it counts what that request used. */
export function interviewModel(timeoutMs?: number): InterviewModel {
  const usage = { inputTokens: 0, outputTokens: 0 }
  const settings = modelSettingsFromEnv(process.env)
  if (!settings) {
    return { name: null, usage, complete: () => Promise.reject(new Error('No interview model is set up')) }
  }
  return {
    name: settings.model,
    usage,
    complete: createModelCall({
      ...settings,
      timeoutMs,
      onUsage: ({ inputTokens, outputTokens }) => {
        usage.inputTokens += inputTokens
        usage.outputTokens += outputTokens
      },
    }),
  }
}
