import { getDefaultClosingRule } from '@/lib/retention-policy'

/** A launched interview always closes by itself, so the launch dialog says when. */
export function closingNote({ closeDate, maxParticipants }: { closeDate?: string; maxParticipants?: number }): string {
  const byDefault = getDefaultClosingRule()
  // Settings show the date in UTC too
  const date = new Date(closeDate ?? byDefault.closeDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })
  return `It closes on ${date} or after ${maxParticipants ?? byDefault.maxParticipants} participants. You can change both in Settings.`
}
