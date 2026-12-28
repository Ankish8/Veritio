/** A guide while it is being written, and what still has to change before anyone can be interviewed with it. */

import { z } from 'zod'
import { asksTwoThings } from './check-line'
import { interviewGuideSchema, LANGUAGES, PROBING_LEVELS, type InterviewGuide } from './guide'
import { isLeading } from './leading'
import { estimateMinutes } from './time'

/** The same shape as a real guide, but nothing has to be filled in yet. */
export const guideDraftSchema = z.object({
  version: z.literal(1).default(1),
  goal: z.string().max(1000).default(''),
  language: z.enum(LANGUAGES).default('en'),
  minutes: z.number().int().min(10).max(45).default(20),
  welcome: z.string().max(600).default(''),
  helpMessage: z.string().max(600).default(''),
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        ask: z.string().max(400).default(''),
        covers: z.array(z.string().max(160)).max(6).default([]),
        required: z.boolean().default(true),
        probing: z.enum(PROBING_LEVELS).default('light'),
        show: z
          .object({ kind: z.enum(['image', 'link']), url: z.string().max(2000), label: z.string().max(120) })
          .nullable()
          .default(null),
      })
    )
    .max(30)
    .default([]),
})

export type GuideDraft = z.infer<typeof guideDraftSchema>
export type DraftQuestion = GuideDraft['questions'][number]

export interface GuideProblem {
  /** An error stops the launch. A warning is advice. */
  level: 'error' | 'warning'
  code: 'goal' | 'no_questions' | 'question' | 'show' | 'leading' | 'double' | 'too_long'
  /** Null when it is about the guide as a whole. */
  questionId: string | null
  message: string
}

export function emptyGuide(): GuideDraft {
  return guideDraftSchema.parse({})
}

/** Null while something is still missing. */
export function readyGuide(draft: GuideDraft): InterviewGuide | null {
  const result = interviewGuideSchema.safeParse(withoutBlanks(draft))
  return result.success ? result.data : null
}

export function guideProblems(draft: GuideDraft): GuideProblem[] {
  const guide = withoutBlanks(draft)
  const problems: GuideProblem[] = []
  const add = (level: GuideProblem['level'], code: GuideProblem['code'], questionId: string | null, message: string) =>
    problems.push({ level, code, questionId, message })

  if (guide.goal.length === 0) add('error', 'goal', null, 'Say what you want to learn.')
  else if (guide.goal.length < 10) add('error', 'goal', null, 'Describe what you want to learn in a full sentence.')
  if (guide.questions.length === 0) add('error', 'no_questions', null, 'Add at least one question.')

  for (const { id, ask, show } of guide.questions) {
    if (ask.length === 0) add('error', 'question', id, 'Write the question.')
    else if (ask.length < 3) add('error', 'question', id, 'This question is too short.')
    else {
      if (asksTwoThings(ask)) add('warning', 'double', id, 'This asks two things at once. People often answer only one.')
      if (isLeading(ask, [])) add('warning', 'leading', id, 'This may suggest an answer. Try a more neutral wording.')
    }
    if (show && !isWebAddress(show.url)) add('error', 'show', id, 'The address must start with https://')
    else if (show && show.label.length === 0) add('error', 'show', id, 'Say what people are looking at.')
  }

  const needed = estimateMinutes(guide)
  if (guide.questions.length > 0 && needed > guide.minutes) {
    add('warning', 'too_long', null, `These questions need about ${needed} minutes, and you allow ${guide.minutes}. Optional questions are dropped first.`)
  }
  return problems
}

/** Empty lines are part of writing, not of the guide. */
function withoutBlanks(draft: GuideDraft): GuideDraft {
  return {
    ...draft,
    goal: draft.goal.trim(),
    welcome: draft.welcome.trim(),
    helpMessage: draft.helpMessage.trim(),
    questions: draft.questions.map((question) => ({
      ...question,
      ask: question.ask.trim(),
      covers: question.covers.map((cover) => cover.trim()).filter(Boolean),
      show: question.show && { ...question.show, url: question.show.url.trim(), label: question.show.label.trim() },
    })),
  }
}

function isWebAddress(url: string): boolean {
  return url.startsWith('https://') && URL.canParse(url)
}
