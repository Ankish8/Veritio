/** The interview guide: what a researcher sets up before anyone is interviewed. */

import { z } from 'zod'

export const LANGUAGES = ['en', 'hi'] as const
export type Language = (typeof LANGUAGES)[number]

/** How far to dig when an answer is thin. */
export const PROBING_LEVELS = ['none', 'light', 'deep'] as const
export type Probing = (typeof PROBING_LEVELS)[number]

export const MAX_FOLLOW_UPS: Record<Probing, number> = { none: 0, light: 1, deep: 3 }

/** The last question of every interview, "Would you change or add anything?", is not in the guide. */
export const CLOSING_ID = 'closing'

/** http too, because self-hosted storage and test sites often have no https. */
export function isWebAddress(url: string): boolean {
  return /^https?:\/\//i.test(url) && URL.canParse(url)
}

const showSchema = z.object({
  kind: z.enum(['image', 'link']),
  url: z
    .string()
    .url()
    .max(2000)
    .refine(isWebAddress, 'Enter a full web address'),
  label: z.string().trim().min(1).max(120),
})

export const guideQuestionSchema = z.object({
  id: z.string().min(1).max(64),
  /** Said word for word. */
  ask: z.string().trim().min(3).max(400),
  /** What a good answer covers. Never shown to the participant. */
  covers: z.array(z.string().trim().min(1).max(160)).max(6).default([]),
  /** Required questions are always asked. The others go first when time is short. */
  required: z.boolean().default(true),
  probing: z.enum(PROBING_LEVELS).default('light'),
  /** An image or link to look at while answering. */
  show: showSchema.nullable().default(null),
})

export const interviewGuideSchema = z
  .object({
    version: z.literal(1),
    /** What the researcher wants to learn. Never shown to the participant. */
    goal: z.string().trim().min(10).max(1000),
    language: z.enum(LANGUAGES),
    minutes: z.number().int().min(10).max(45),
    /** Said after the standard welcome. */
    welcome: z.string().trim().max(600).default(''),
    /** Where someone in danger can find help. Has a safe default. */
    helpMessage: z.string().trim().max(600).default(''),
    questions: z.array(guideQuestionSchema).min(1).max(30),
  })
  .superRefine(({ questions }, context) => {
    const seen = new Set<string>([CLOSING_ID])
    for (const [index, { id }] of questions.entries()) {
      if (seen.has(id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['questions', index, 'id'],
          message: 'Each question needs its own id',
        })
      }
      seen.add(id)
    }
  })

export type InterviewGuide = z.infer<typeof interviewGuideSchema>
export type GuideQuestion = z.infer<typeof guideQuestionSchema>
export type Show = z.infer<typeof showSchema>
