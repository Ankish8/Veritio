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

/** What a study may use of the AI model in a day. The second one is only for the question whether someone needs help. */
export type AiBudget = 'interview-ai-study' | 'interview-ai-safety'

const spendTokens = (tier: AiBudget, studyId: string, points: number) => consumeDistributedRateLimits([{ tier, identifier: `${tier}:${studyId}`, points }])

/** False once the budget is used up for today. */
export async function mayAskModel(budget: AiBudget, studyId: string): Promise<boolean> {
  return (await spendTokens(budget, studyId, 1)).allowed
}

/** Known only afterwards, so the last step can go over the limit. */
export async function countTokens(budget: AiBudget, studyId: string, tokens: number): Promise<void> {
  if (tokens > 0) await spendTokens(budget, studyId, tokens)
}

export function limitTests(userId: string): Promise<void> {
  return spend([{ tier: 'interview-test', identifier: `interview:test:${userId}` }])
}

export function limitDrafts(userId: string): Promise<void> {
  return spend([{ tier: 'interview-draft', identifier: `interview:draft:${userId}` }])
}
