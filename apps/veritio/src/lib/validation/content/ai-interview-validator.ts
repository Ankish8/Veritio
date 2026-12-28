import { emptyGuide, guideProblems, type GuideDraft } from '@veritio/interview-engine'
import type { ValidationIssue } from '../types'
import { createIssue, truncateText } from '../utils'

/** Warnings about wording and length show up in the guide itself. They don't stop a launch. */
export function validateInterviewGuide(guide: GuideDraft = emptyGuide()): ValidationIssue[] {
  return guideProblems(guide)
    .filter(({ level }) => level === 'error')
    .map(({ code, questionId, message }) => {
      const position = guide.questions.findIndex(({ id }) => id === questionId)
      const itemLabel = position === -1 ? undefined : truncateText(guide.questions[position].ask.trim(), 30) || `Question ${position + 1}`
      return createIssue(
        'ai_interview_content',
        message,
        { tab: 'interview-guide', questionId },
        { itemId: questionId ?? undefined, itemLabel, rule: code }
      )
    })
}
