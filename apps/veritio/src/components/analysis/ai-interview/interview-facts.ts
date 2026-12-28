import { endingLabel, LANGUAGE_NAMES } from '@/lib/ai-interview/outcomes'
import { formatDate, formatTime } from '@/lib/utils'
import { answeredCount, type InterviewResult } from '@/services/results/ai-interview'

export function answeredOf(interview: InterviewResult): string {
  return `${answeredCount(interview)} of ${interview.questions.length} answered`
}

/** The interview in one line. Only for the browser, because the date depends on where someone is. */
export function interviewFacts(interview: InterviewResult): string {
  return [formatDate(interview.startedAt), formatTime(interview.activeMs), answeredOf(interview), LANGUAGE_NAMES[interview.language], endingLabel(interview.endReason)].join(' · ')
}
