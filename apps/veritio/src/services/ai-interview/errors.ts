export type InterviewErrorCode = 'not_available' | 'not_ready' | 'too_many' | 'not_saved' | 'not_found' | 'no_session' | 'no_model'

const ERRORS: Record<InterviewErrorCode, { status: number; message: string }> = {
  not_available: { status: 403, message: 'AI interviews are not available for this account' },
  not_ready: { status: 409, message: 'This interview is not ready yet' },
  too_many: { status: 429, message: 'Too many requests. Please try again later.' },
  not_saved: { status: 503, message: 'Your answer could not be saved. Please try again.' },
  not_found: { status: 404, message: 'Interview not found' },
  no_session: { status: 401, message: 'Invalid session' },
  no_model: { status: 503, message: 'The AI could not write a guide. Please try again.' },
}

export class InterviewError extends Error {
  constructor(
    readonly code: InterviewErrorCode,
    message = ERRORS[code].message
  ) {
    super(message)
    this.name = 'InterviewError'
  }

  get status(): number {
    return ERRORS[this.code].status
  }
}

type Reply = { status: number; body: unknown }

/** Runs an endpoint. Our own errors become a reply that says what is wrong. */
export async function reply(work: () => Promise<Reply>): Promise<Reply> {
  try {
    return await work()
  } catch (error) {
    if (!(error instanceof InterviewError)) throw error
    return { status: error.status, body: { error: error.message, code: error.code } }
  }
}
