import { emptyGuide, guideProblems, type GuideDraft } from '@veritio/interview-engine'
import type { ValidationIssue } from '../types'
import { createIssue } from '../utils'

/** Warnings about wording and length show up in the guide itself. They don't stop a launch. */
export function validateInterviewGuide(guide: GuideDraft = emptyGuide()): ValidationIssue[] {
  return guideProblems(guide)
    .filter(({ level }) => level === 'error')
    .map(({ code, questionId, message }) => {
      const itemId = questionId ?? code
      const position = guide.questions.findIndex(({ id }) => id === questionId)
      const itemLabel = position === -1 ? undefined : `Question ${position + 1}`
      return createIssue(
        'ai_interview_content',
        itemLabel ? `${itemLabel}: ${message}` : message,
        { tab: 'interview-guide', itemId },
        { itemId, itemLabel, rule: code }
      )
    })
}
