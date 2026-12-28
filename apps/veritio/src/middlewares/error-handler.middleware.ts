import { ZodError } from 'zod'

/** Most validation errors in one reply or log line. A bad list can cause thousands. */
const MAX_LISTED_ISSUES = 50

/** The first validation errors, short enough for a reply or the log. */
export function listIssues(error: ZodError) {
  return error.issues.slice(0, MAX_LISTED_ISSUES)
}

/**
 * Error handler middleware for Motia API endpoints.
 * Catches unhandled errors and returns consistent JSON responses.
 */
export async function errorHandlerMiddleware(_req: any, ctx: any, next: () => Promise<any>) {
  try {
    return await next()
  } catch (error: any) {
    if (error instanceof ZodError) {
      const details = listIssues(error).map(issue => ({ path: issue.path.join('.'), message: issue.message, code: issue.code }))
      ctx.logger?.warn('Validation failed', { errors: details, total: error.issues.length })
      return { status: 400, body: { error: 'Validation failed', details } }
    }

    const message = error instanceof Error ? error.message : 'Unknown error'
    ctx.logger?.error('Unhandled error in step handler', { error: message, stack: error?.stack })
    return { status: 500, body: { error: 'Internal Server Error' } }
  }
}
