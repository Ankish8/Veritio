import { questionMessages, readQuestions, type DraftQuestion, type QuestionBrief } from '@veritio/interview-engine'
import type { SubmissionLogger } from '../participant/submissions/verification'
import { InterviewError } from './errors'
import { interviewModel } from './model'

/** Below the 30 seconds after which the engine drops a request. */
const TIMEOUT_MS = 25_000

/** Suggestions only. Nothing is saved until the researcher takes them over. */
export async function writeQuestions(brief: QuestionBrief, logger?: SubmissionLogger): Promise<DraftQuestion[]> {
  const model = interviewModel(TIMEOUT_MS)
  let questions: DraftQuestion[] = []
  try {
    questions = readQuestions(await model.complete(questionMessages(brief)), brief)
  } catch (error) {
    logger?.warn('Could not draft interview questions', { model: model.name, error: error instanceof Error ? error.message : String(error) })
  }
  if (questions.length === 0) throw new InterviewError('no_model')
  return questions
}
