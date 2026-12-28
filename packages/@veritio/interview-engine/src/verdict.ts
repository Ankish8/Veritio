/** Reads the model's replies. Anything unexpected becomes null: no judgment. */

export const STATUSES = [
  'complete',
  'partial',
  'declined',
  'off_topic',
  'about_study',
  'question',
  'repeat',
  'thinking',
  'unclear',
  'stop',
] as const
export type Status = (typeof STATUSES)[number]

/** What someone may ask next to their answer. */
const ALSO_ASKED = ['about_study', 'question'] as const

/** What they want after a check-in. */
export const WISHES = ['danger', 'stop', 'go_on', 'unclear'] as const
export type Wish = (typeof WISHES)[number]

export interface Verdict {
  /** 'unread' is our own: the model failed, or its provider refused to read the answer. */
  status: Status | 'unread'
  note: string
  /** Positions in the question's `covers`, counted from 0. */
  covered: number[]
  /** Later questions this answer already answers. */
  later: string[]
  /** The follow-up the model suggests. Not checked yet. */
  line: string
  /** What they asked in the same breath as their answer. */
  alsoAsked: (typeof ALSO_ASKED)[number] | null
}

export function readVerdict(content: string, coverCount: number, laterIds: readonly string[]): Verdict | null {
  const reply = readJson(content)
  const status = STATUSES.find((known) => known === reply?.status)
  if (!reply || !status) return null

  return {
    status,
    note: typeof reply.note === 'string' ? reply.note.slice(0, 200) : '',
    covered: asList(reply.covered)
      .map((point) => Number(point) - 1)
      .filter((point) => Number.isInteger(point) && point >= 0 && point < coverCount),
    later: laterIds.filter((id) => asList(reply.later).includes(id)),
    line: typeof reply.line === 'string' ? reply.line : '',
    alsoAsked: (isAnswer(status) && ALSO_ASKED.find((known) => known === reply.asked)) || null,
  }
}

export function isAnswer(status: Verdict['status']): boolean {
  return status === 'complete' || status === 'partial'
}

export function readNeedsHelp(content: string): boolean | null {
  const needsHelp = readJson(content)?.needs_help
  return typeof needsHelp === 'boolean' ? needsHelp : null
}

export function readWish(content: string): Wish | null {
  const wish = readJson(content)?.wish
  return WISHES.find((known) => known === wish) ?? null
}

/** The one text a reply holds. */
export function readText(content: string, key: 'line' | 'recap'): string {
  const text = readJson(content)?.[key]
  return typeof text === 'string' ? text : ''
}

/** Some models wrap their JSON in a code block or a sentence. */
export function readJson(content: string): Record<string, unknown> | null {
  const json = content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1)
  try {
    const value: unknown = JSON.parse(json)
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
