/** What the browser knows about the conversation. No React and no requests in here. */

import type { Language, TurnKind } from '@veritio/interview-engine'
import type { InterviewTurn, InterviewView, ParticipantEvent } from '@/lib/ai-interview/types'

/** A step on its way to the server. Sending the very same one again is safe. */
export interface SentStep {
  event: ParticipantEvent
  revision: number
  /** How many turns the browser had at that moment. */
  seen: number
}

/** A reply only carries the turns the browser did not have yet. */
export function mergeTurns(known: readonly InterviewTurn[], incoming: readonly InterviewTurn[]): InterviewTurn[] {
  const byPosition = new Map([...known, ...incoming].map((turn) => [turn.position, turn]))
  return [...byPosition.values()].sort((a, b) => a.position - b.position)
}

/** A step can be refused because only the reply to the first try got lost. Then the answer is there all the same. */
export function wasHeard({ event, seen }: SentStep, turns: readonly InterviewTurn[]): boolean {
  if (event.type !== 'answer') return true
  return turns.some(({ role, position, text }) => role === 'participant' && position >= seen && text === event.text)
}

/** The interviewer's latest lines begin right after the last answer. */
export function latestLinesFrom(turns: readonly InterviewTurn[]): number {
  return turns.map(({ role }) => role).lastIndexOf('participant') + 1
}

/** The interviewer says more right after these. After every other line it waits for a reply. */
const LEADS_ON: ReadonlySet<TurnKind> = new Set(['welcome', 'bridge', 'clarification'])

/** Lines that belong together. Someone who skips a question leaves no line, but what follows is still a new group. */
export function groupTurns(turns: readonly InterviewTurn[]): InterviewTurn[][] {
  const groups: InterviewTurn[][] = []
  for (const turn of turns) {
    const group = groups.at(-1)
    const last = group?.at(-1)
    if (group && last?.role === turn.role && LEADS_ON.has(last.kind)) group.push(turn)
    else groups.push([turn])
  }
  return groups
}

/** After the help message there are no more questions, and none for whoever stops when asked if they can go on. */
export function leavesQuietly({ turns, endReason }: Pick<InterviewView, 'turns' | 'endReason'>): boolean {
  // The last line is the goodbye.
  const before = turns.filter(({ role }) => role === 'interviewer').at(-2)
  return endReason === 'distress' || before?.kind === 'check_in'
}

/** Puts a text back into the answer box, in front of what was typed in the meantime. */
export function putBack(text: string, draft: string): string {
  return [text, draft].filter((part) => part.trim()).join('\n\n')
}

/** A text that was put back because no reply came may have been heard after all. Then only what was added to it is left. */
export function withoutHeard(draft: string, newTurns: readonly InterviewTurn[]): string {
  const whole = draft.trim()
  const heard = newTurns.find(({ role, text }) => role === 'participant' && `${whole}\n\n`.startsWith(`${text}\n\n`))
  return heard ? whole.slice(heard.text.length).trim() : draft
}

/** For the lang attribute. The interviewer follows the script people write in, whatever the interview is in. */
export function lineLanguage(text: string, interviewLanguage: Language): 'en' | 'hi' | 'hi-Latn' {
  if (/\p{Script=Devanagari}/u.test(text)) return 'hi'
  return interviewLanguage === 'hi' ? 'hi-Latn' : 'en'
}
