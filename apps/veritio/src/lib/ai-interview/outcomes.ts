/** How questions and interviews ended, in the words the team reads. */

import type { EndReason, Outcome } from '@veritio/interview-engine'

interface Wording {
  label: string
  explains: string
}

const OUTCOMES: Record<Outcome, Wording> = {
  answered: { label: 'Answered', explains: 'They answered the question.' },
  partly: { label: 'Partly answered', explains: 'Something was still missing when the follow-ups or the time ran out.' },
  declined: { label: 'Skipped', explains: 'They did not want to answer.' },
  off_topic: { label: 'Off topic', explains: 'They talked about something else.' },
  unclear: { label: 'Unclear', explains: 'The AI interviewer could not make sense of the answer.' },
  unread: { label: 'Not checked', explains: 'The AI interviewer could not check this answer, so it asked no follow-up.' },
  sensitive: { label: 'May need help', explains: 'Something they said may mean that they need help from a person.' },
  already_answered: { label: 'Answered earlier', explains: 'An earlier answer covered this, so it was not asked.' },
  no_time: { label: 'Not asked', explains: 'There was no time left for this question.' },
}
const UNFINISHED: Wording = { label: 'Not finished', explains: 'They have not finished this question.' }
const NOT_REACHED: Wording = { label: 'Not reached', explains: 'The interview did not get to this question.' }

/** An outcome is null when the interview ended before the question did. */
export function outcomeWording(outcome: Outcome | null, wasAsked: boolean): Wording {
  if (outcome) return OUTCOMES[outcome]
  return wasAsked ? UNFINISHED : NOT_REACHED
}

const ENDINGS: Record<EndReason, string> = {
  completed: 'Finished',
  time_up: 'The time was up',
  participant: 'They stopped early',
  distress: 'Ended with the help message',
}

export function endingLabel(endReason: EndReason | null): string {
  return endReason ? ENDINGS[endReason] : 'Not finished yet'
}

/** Finished after the plan's response limit was reached. The database keeps them like someone who left. */
export const OVER_LIMIT = 'over_limit'
export const OVER_LIMIT_EXPLAINED = 'They finished after your plan’s response limit was reached, so their answers don’t count in the results.'

/** The status of a participant, which decides whether an interview counts. */
export function statusLabel(status: string | null | undefined): string {
  if (status === 'completed') return 'Completed'
  if (status === OVER_LIMIT) return 'Finished, not counted'
  return status === 'abandoned' ? 'Left early' : 'In progress'
}

export const LANGUAGE_NAMES = { en: 'English', hi: 'Hindi' } as const
