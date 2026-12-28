import { consumeDistributedRateLimits, type DistributedRateLimitCheck } from '../../middlewares/rate-limit'
import { InterviewError } from './errors'

/** Every interview costs us money, so each of these has a limit. The numbers are in rate-limit/config.ts. */
async function spend(checks: DistributedRateLimitCheck[]): Promise<void> {
  const { allowed } = await consumeDistributedRateLimits(checks)
  if (!allowed) throw new InterviewError('too_many')
}

/** Without a known address, everyone would share one budget. The limit per study still holds. */
export function limitStarts(studyId: string, ip: string | null): Promise<void> {
  return spend([
    ...(ip ? [{ tier: 'interview-start-ip' as const, identifier: `interview:start:ip:${ip}` }] : []),
    { tier: 'interview-start-study' as const, identifier: `interview:start:study:${studyId}` },
  ])
}

/** A step that someone else has already taken costs nothing, so only the current one has its own limit. */
export function limitSteps({ id, revision }: { id: string; revision: number }, sentRevision: number): Promise<void> {
  return spend([
    { tier: 'interview-step', identifier: `interview:step:${id}` },
    ...(sentRevision === revision ? [{ tier: 'interview-same-step' as const, identifier: `interview:step:${id}:${revision}` }] : []),
  ])
}

export function limitTests(userId: string): Promise<void> {
  return spend([{ tier: 'interview-test', identifier: `interview:test:${userId}` }])
}

export function limitDrafts(userId: string): Promise<void> {
  return spend([{ tier: 'interview-draft', identifier: `interview:draft:${userId}` }])
}
