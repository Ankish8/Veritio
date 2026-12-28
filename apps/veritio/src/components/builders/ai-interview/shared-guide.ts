import type * as Y from 'yjs'
import { guideDraftSchema, type GuideDraft } from '@veritio/interview-engine'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'

/**
 * The guide in the document that everyone in the builder shares. It has one entry
 * for each thing two people can change without getting in each other's way:
 * "goal", "order", "k3v9x2ab/ask" and so on.
 */
type SharedGuide = Y.Map<unknown>

const QUESTION_FIELDS = ['ask', 'covers', 'required', 'probing', 'show']

export const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function toEntries({ questions, ...details }: GuideDraft): Record<string, unknown> {
  const entries: Record<string, unknown> = { ...details, order: questions.map(({ id }) => id) }
  for (const { id, ...fields } of questions) {
    for (const [field, value] of Object.entries(fields)) entries[`${id}/${field}`] = value
  }
  return entries
}

export function writeGuide(shared: SharedGuide, guide: GuideDraft): void {
  const entries = toEntries(guide)
  for (const key of [...shared.keys()]) {
    if (!(key in entries)) shared.delete(key)
  }
  for (const [key, value] of Object.entries(entries)) {
    if (!isSame(shared.get(key), value)) shared.set(key, value)
  }
}

/** Null when nobody has put a guide there yet. */
export function readGuide(shared: SharedGuide): GuideDraft | null {
  const order = shared.get('order')
  if (!Array.isArray(order)) return null

  const details: Record<string, unknown> = {}
  const byId = new Map<string, Record<string, unknown>>()
  for (const [key, value] of shared.entries()) {
    const slash = key.lastIndexOf('/')
    if (slash === -1) details[key] = value
    else {
      const id = key.slice(0, slash)
      byId.set(id, { ...byId.get(id), [key.slice(slash + 1)]: value })
    }
  }

  // Two people who add a question at the same time only see their own in the order.
  const ids = [...order.filter((id) => byId.has(id)), ...[...byId.keys()].filter((id) => !order.includes(id)).sort()]
  const questions = ids
    .map((id) => ({ ...byId.get(id), id }))
    // What is left of a question that one person removed while another changed it.
    .filter((question) => QUESTION_FIELDS.every((field) => field in question))
    .slice(0, GUIDE_LIMITS.questions)

  const result = guideDraftSchema.safeParse({ ...details, questions })
  return result.success ? result.data : null
}
