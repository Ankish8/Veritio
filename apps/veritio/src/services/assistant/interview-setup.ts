/** What can be done with an AI interview outside of the builder: by the assistant, the REST API and the MCP server. */

import { guideProblems, type GuideDraft } from '@veritio/interview-engine'

/** The guide is written in the builder for now. Sentences without their full stop, like all errors here. */
export const INTERVIEW_REFUSALS = {
  create: 'AI interviews are created in the Veritio dashboard, because their guide is written in the builder',
  content: 'The guide of an AI interview is written in the builder in the Veritio dashboard, and can only be read here',
  settings: 'AI interviews have no settings here: the length, the language and the questions are part of the guide, which is written in the builder in the Veritio dashboard',
  instructions: 'The instructions of an AI interview stay on, because that is where participants agree to be interviewed',
  insights: 'There are no insights reports about AI interviews yet. The answers and transcripts are in the results of the study',
} as const

/** What a finding is about when it isn't about one question. */
const WHOLE_GUIDE = 'Interview guide'

export interface GuideFinding {
  /** An error stops the launch. A warning is advice. */
  level: 'error' | 'warning'
  /** The question it is about, or the guide as a whole. */
  item: string
  detail: string
}

export function guideFindings(guide: GuideDraft): GuideFinding[] {
  return guideProblems(guide).map(({ level, questionId, message }) => {
    const index = guide.questions.findIndex(({ id }) => id === questionId)
    return { level, item: index === -1 ? WHOLE_GUIDE : `Question ${index + 1}`, detail: message.replace(/\.$/, '') }
  })
}

/** Null when people can be interviewed with this guide, else what to do first. */
export function unfinishedGuide(guide: GuideDraft): string | null {
  const missing = guideFindings(guide).filter(({ level }) => level === 'error')
  if (missing.length === 0) return null
  const lines = missing.slice(0, 5).map(({ item, detail }) => (item === WHOLE_GUIDE ? `${detail}.` : `${item}: ${detail}.`))
  return `The interview guide is not finished. ${lines.join(' ')}`
}

/** Says why these settings can't be saved, or null. Settings reach participants' browsers, so only the study flow belongs there. */
export function refusedSettings(settings: Record<string, unknown>): string | null {
  if (Object.keys(settings).some((key) => key !== 'studyFlow')) return INTERVIEW_REFUSALS.settings
  const flow = settings.studyFlow as { activityInstructions?: { enabled?: unknown } } | undefined
  return flow?.activityInstructions?.enabled === false ? INTERVIEW_REFUSALS.instructions : null
}
