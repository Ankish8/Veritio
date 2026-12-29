import { INTERVIEW_CONSENT_VERSION, type InterviewView, type StepResult } from '@/lib/ai-interview/types'
import type { ResponsePreventionData } from '@/hooks/use-response-prevention'
import type { SentStep } from './conversation'

/** Why something failed, told apart by what people can do about it. */
export type Problem =
  /** Sent again by itself as soon as they are back online. */
  | 'offline'
  /** The connection or the server failed. Trying again helps. */
  | 'unreachable'
  | 'slow'
  | 'too_many'
  /** The study takes no interviews right now. */
  | 'closed'
  /** The interview or the session does not exist anymore. */
  | 'gone'
  // Only while a team member tries it out:
  | 'signed_out'
  | 'no_access'
  | 'not_allowed'
  | 'unfinished_guide'

export class RequestProblem extends Error {
  constructor(readonly problem: Problem) {
    super(`Interview request failed: ${problem}`)
    this.name = 'RequestProblem'
  }
}

export interface InterviewRequests {
  /** Starts the interview, or carries on with it. */
  open: () => Promise<InterviewView>
  step: (interviewId: string, step: SentStep) => Promise<StepResult>
}

/**
 * By the code in the reply, or else by the status. Anything else is worth another try.
 * A 404 without our code is one of those: every address gives it while the server restarts.
 */
type Problems = Record<string, Problem>

const FOR_PARTICIPANTS: Problems = {
  no_session: 'gone',
  not_found: 'gone',
  not_available: 'closed',
  not_ready: 'closed',
  429: 'too_many',
}
const FOR_TESTS: Problems = {
  401: 'signed_out',
  403: 'no_access',
  not_found: 'no_access',
  not_available: 'not_allowed',
  not_ready: 'unfinished_guide',
  429: 'too_many',
}

/** Why someone could not be registered as a participant. The status is 0 when no reply came. */
export function registrationProblem(status: number): Problem {
  if (status === 0 && navigator.onLine === false) return 'offline'
  if (status === 403) return 'closed'
  // The password was changed in the meantime. Whoever starts again is asked for the new one.
  if (status === 401) return 'gone'
  return status === 429 ? 'too_many' : 'unreachable'
}

/** The server needs 10 seconds at most. */
const TIMEOUT_MS = 30_000

async function post<Reply>(path: string, body: unknown, problems: Problems): Promise<Reply> {
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw new RequestProblem('slow')
    throw new RequestProblem(navigator.onLine === false ? 'offline' : 'unreachable')
  }
  const reply = (await response.json().catch(() => null)) as { data?: Reply; code?: string } | null
  if (response.ok && reply?.data) return reply.data
  throw new RequestProblem(problems[reply?.code ?? ''] ?? problems[response.status] ?? 'unreachable')
}

export interface ParticipantDetails {
  demographicData: Record<string, unknown> | null | undefined
  preventionData: ResponsePreventionData
}

export function participantRequests(
  studyCode: string,
  sessionToken: string,
  { demographicData, preventionData }: ParticipantDetails
): InterviewRequests {
  const path = `/api/participate/${encodeURIComponent(studyCode)}/interview`
  return {
    open: () =>
      post(path, { sessionToken, consentVersion: INTERVIEW_CONSENT_VERSION, demographicData, ...preventionData }, FOR_PARTICIPANTS),
    step: (_interviewId, step) => post(`${path}/steps`, { sessionToken, ...step }, FOR_PARTICIPANTS),
  }
}

/** For the preview. These interviews are kept apart from what participants say. */
export function testRequests(studyId: string): InterviewRequests {
  const path = `/api/studies/${studyId}/interview-tests`
  return {
    open: () => post(path, {}, FOR_TESTS),
    step: (interviewId, step) => post(`${path}/${interviewId}/steps`, step, FOR_TESTS),
  }
}
