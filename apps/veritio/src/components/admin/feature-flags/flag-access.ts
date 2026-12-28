/** Who a feature flag is on for, as the admin page shows and changes it. */

export type FlagScope = 'global' | 'user' | 'organization'

export interface FeatureFlag {
  id: string
  key: string
  name: string
  description: string | null
  enabled: boolean
  scope: FlagScope
  scope_ids: string[] | null
  updated_at: string
}

/** Both lists stay while the admin tries out the options. Only the one that fits the scope is saved. */
export interface FlagAccess {
  scope: FlagScope
  /** Email addresses or user ids. */
  user: string[]
  /** Workspace ids. */
  organization: string[]
  /** People who were typed but are not on the list yet. */
  draft: string
}

export const NOBODY: FlagAccess = { scope: 'user', user: [], organization: [], draft: '' }

export function readAccess({ scope, scope_ids }: Pick<FeatureFlag, 'scope' | 'scope_ids'>): FlagAccess {
  return { ...NOBODY, scope, ...(scope !== 'global' && { [scope]: scope_ids ?? [] }) }
}

export function accessBody(access: FlagAccess): { scope: FlagScope; scopeIds: string[] } {
  return { scope: access.scope, scopeIds: access.scope === 'global' ? [] : access[access.scope] }
}

/** True when a change lets everyone in who could not get in before. That needs a second yes. */
export function opensToEveryone(
  before: Pick<FeatureFlag, 'enabled' | 'scope'> | null,
  after: { enabled: boolean; scope?: FlagScope }
): boolean {
  const wasOpen = before !== null && before.enabled && before.scope === 'global'
  return !wasOpen && after.enabled && (after.scope ?? before?.scope) === 'global'
}

const NAMES_SHOWN = 2

/** `who` can use it right now. */
export function summarizeAccess(
  { enabled, scope, scope_ids }: Pick<FeatureFlag, 'enabled' | 'scope' | 'scope_ids'>,
  workspaceNames: Record<string, string>
): { who: string; detail: string | null } {
  const ids = scope_ids ?? []
  if (scope !== 'global' && ids.length === 0) return { who: 'Nobody', detail: 'The list is empty' }
  const listed = scope === 'global' ? 'Everyone' : count(ids.length, scope)
  if (!enabled) return { who: 'Nobody', detail: `${listed} when switched on` }
  if (scope === 'global') return { who: listed, detail: null }

  const names = ids.slice(0, NAMES_SHOWN).map((id) => workspaceNames[id] ?? id)
  const more = ids.length - names.length
  return { who: listed, detail: names.join(', ') + (more > 0 ? ` and ${more} more` : '') }
}

function count(length: number, scope: 'user' | 'organization'): string {
  if (scope === 'user') return length === 1 ? '1 person' : `${length} people`
  return length === 1 ? '1 workspace' : `${length} workspaces`
}

const PERSON = /^([^\s@]+@[^\s@]+\.[^\s@]+|[\w-]{16,})$/

/** Puts the people who were typed or pasted on the list. What can't be one, most likely a typo, stays in the field. */
export function takeDraft(access: FlagAccess): FlagAccess {
  const parts = access.draft.split(/[\s,;<>]+/).filter(Boolean)
  return {
    ...access,
    user: withoutRepeats([...access.user, ...parts.filter((part) => PERSON.test(part))]),
    draft: parts.filter((part) => !PERSON.test(part)).join(' '),
  }
}

/** Addresses count as the same however they are written. */
function withoutRepeats(people: string[]): string[] {
  const written = people.map((person) => person.toLowerCase())
  return people.filter((_, index) => written.indexOf(written[index]) === index)
}
