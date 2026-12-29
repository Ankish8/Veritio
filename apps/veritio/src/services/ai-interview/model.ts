import { createModelCall, modelSettingsFromEnv, type ModelCall } from '@veritio/interview-engine'

export interface InterviewModel {
  /** Null without a model. The interviewer then asks every question without following up. */
  name: string | null
  complete: ModelCall
  usage: { inputTokens: number; outputTokens: number }
}

/** One per request, because it counts what that request used. */
export function interviewModel(timeoutMs?: number): InterviewModel {
  const settings = modelSettingsFromEnv(process.env)
  if (!settings) return noModel('No interview model is set up')

  const usage = { inputTokens: 0, outputTokens: 0 }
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

export function noModel(reason: string): InterviewModel {
  return { name: null, usage: { inputTokens: 0, outputTokens: 0 }, complete: () => Promise.reject(new Error(reason)) }
}
