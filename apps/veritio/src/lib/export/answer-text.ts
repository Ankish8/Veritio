import type { Json } from '@veritio/study-types'

type Named = string | { id: string; label?: string; leftLabel?: string; rightLabel?: string }

/** Where the question types keep what people can choose. */
const LISTS = ['options', 'items', 'rows', 'columns', 'scales']

/** A stored answer in the words that were on the screen, for one cell of a spreadsheet. */
export function answerText(config: Json | null, answer: Json | null | undefined): string {
  const lists = (config ?? {}) as Record<string, Named[] | undefined>
  const names = new Map(
    LISTS.flatMap((list) => lists[list] ?? []).map((item) =>
      typeof item === 'string' ? [item, item] : [item.id, item.label ?? `${item.leftLabel} / ${item.rightLabel}`]
    )
  )

  function words(part: Json | undefined, between = '; '): string {
    if (part === null || part === undefined) return ''
    if (typeof part === 'boolean') return part ? 'Yes' : 'No'
    if (Array.isArray(part)) return part.map((entry) => words(entry)).join(between)
    if (typeof part !== 'object') return names.get(String(part)) ?? String(part)
    if (part.value !== undefined) return words(part.value)
    const chosen = part.optionIds ?? part.optionId ?? part.selected
    if (chosen !== undefined) {
      const other = part.otherText ? `Other: ${part.otherText}` : 'Other'
      return [chosen].flat().map((id) => (id === 'other' ? other : words(id))).join(between)
    }
    return Object.entries(part).map(([id, entry]) => `${words(id)}: ${words(entry, ', ')}`).join(between)
  }

  return words(answer)
}
