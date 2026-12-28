/**
 * What came out of the interviews, short enough for an AI model to read.
 *
 * Leaves out what the team wants to learn and what a good answer covers, because
 * what the assistant says can end up in other apps.
 */

import { CLOSING_ID } from '@veritio/interview-engine'
import { outcomeWording } from '../../lib/ai-interview/outcomes'
import { markParticipantText } from '../../lib/untrusted-text'
import { answersByQuestion, type InterviewResult, type QuestionResult } from '../results/ai-interview'
import type { InterviewOverviewData } from '../results/ai-interview-overview'

/** The assistant cuts anything over 8000 characters to pieces, see truncateToolResult. */
const MAX_CHARACTERS = 7500

/** From generous to bare. The first one that fits is used. */
const OVERVIEW_SIZES = [
  { samples: 5, sample: 300, question: 400 },
  { samples: 3, sample: 240, question: 400 },
  { samples: 3, sample: 160, question: 240 },
  { samples: 2, sample: 120, question: 160 },
  { samples: 1, sample: 120, question: 120 },
  { samples: 1, sample: 60, question: 80 },
  { samples: 0, sample: 0, question: 80 },
]

const ANSWER_SIZES = [
  { answers: Infinity, answer: 1000 },
  { answers: Infinity, answer: 500 },
  { answers: Infinity, answer: 250 },
  { answers: 40, answer: 120 },
  { answers: 20, answer: 120 },
  { answers: 5, answer: 120 },
  { answers: 0, answer: 0 },
]

/** Only these count, as in every other study. */
export function finishedInterviews({ interviews, participants }: InterviewOverviewData): InterviewResult[] {
  const completed = new Set(participants.filter(({ status }) => status === 'completed').map(({ id }) => id))
  return interviews.filter(({ participantId }) => completed.has(participantId))
}

/** Every question with a few answers, or with a question id as many answers to that question as fit. */
export function summarizeInterviews(data: InterviewOverviewData, questionId?: unknown): Record<string, unknown> {
  const questions = answersByQuestion(finishedInterviews(data), data.guide)
  const { id, title, status } = data.study
  const study = { id, title, status }

  if (typeof questionId === 'string' && questionId) {
    const question = questions.find((candidate) => candidate.id === questionId)
    if (!question) return { error: `There is no question with the id ${questionId}. The ids are ${questions.map((candidate) => candidate.id).join(', ')}.` }
    return firstThatFits(ANSWER_SIZES, (size) => oneQuestion(study, question, size))
  }

  const { completionRate, averageDurationMs, averageAnswers, ...counts } = data.metrics
  const metrics = {
    ...counts,
    completionRate: Math.round(completionRate),
    averageDurationMs: Math.round(averageDurationMs),
    averageAnswers: Math.round(averageAnswers * 10) / 10,
  }
  return firstThatFits(OVERVIEW_SIZES, (size) => ({
    study,
    metrics,
    questions: questions.map((question) => ({
      ...counted(question, size.question),
      sampleResponses: question.answers.slice(0, size.samples).map(({ text }) => shorten(text, size.sample)),
    })),
    flowQuestionCount: data.flowQuestions.length,
    _note: 'Only people who finished are counted. sampleResponses are a few of the answers, and long ones are shortened: do not count or generalise from them.',
  }))
}

function oneQuestion(study: Record<string, unknown>, question: QuestionResult, size: (typeof ANSWER_SIZES)[number]): Record<string, unknown> {
  const shown = question.answers.slice(0, size.answers)
  return {
    study,
    question: counted(question, 400),
    answers: shown.map(({ text, outcome }) => ({
      ...(question.id === CLOSING_ID ? {} : { outcome: outcomeWording(outcome, true).label }),
      answer: shorten(text, size.answer),
    })),
    _note: `These are ${shown.length} of ${question.answers.length} answers, newest first. Long ones are shortened.`,
  }
}

function counted({ id, ask, inGuide, reworded, answers, skipped, noAnswer }: QuestionResult, length: number): Record<string, unknown> {
  return {
    id,
    question: shorten(ask, length),
    ...(inGuide ? {} : { removedFromGuide: true }),
    ...(reworded ? { reworded: true } : {}),
    answerCount: answers.length,
    skippedCount: skipped,
    noAnswerCount: noAnswer,
  }
}

function firstThatFits<Size>(sizes: readonly Size[], build: (size: Size) => Record<string, unknown>): Record<string, unknown> {
  let result: Record<string, unknown> = {}
  for (const size of sizes) {
    result = build(size)
    if (JSON.stringify(markParticipantText(result)).length <= MAX_CHARACTERS) break
  }
  return result
}

function shorten(text: string, length: number): string {
  return text.length <= length ? text : `${text.slice(0, length).trimEnd()}…`
}
