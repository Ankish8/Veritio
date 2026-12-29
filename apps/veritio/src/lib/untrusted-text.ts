/**
 * Marks what participants wrote before an AI model reads it.
 *
 * Survey answers, card labels, comments and transcripts are written by
 * arbitrary members of the public and flow straight into an agent's context.
 * Wrapping them in an explicit, named boundary makes the provenance legible to
 * the model, so an "ignore previous instructions" buried in a free-text answer
 * reads as data rather than instruction.
 */
export function untrusted(value: string): string {
  // Encode markup instead of trying to strip one exact closing tag. Encoding
  // handles casing, whitespace and nested/opening-tag variants uniformly and
  // guarantees the wrapper remains the only real tag in the returned string.
  const escaped = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return `<participant_text trust="none">${escaped}</participant_text>`
}

const PARTICIPANT_TEXT_FIELDS = new Set([
  'answer',
  'comment',
  'company',
  'custom_categories',
  'feedback',
  'job_title',
  'label',
  'name',
  'notes',
  'response',
  'response_value',
  'sampleResponses',
  'text',
  'transcript',
  'value',
])

/** Recursively mark participant-authored fields, including nested JSON. */
export function markParticipantText(raw: unknown, field?: string): unknown {
  return mark(raw, Boolean(field && PARTICIPANT_TEXT_FIELDS.has(field)))
}

/** A participant's row: they choose their name and ID themselves, and anyone can change the tags in a link. */
export function markParticipant(row: Record<string, unknown>): Record<string, unknown> {
  const { identifier_value, country, region, city, url_tags, metadata, ...rest } = row
  return {
    ...(mark(rest, false) as Record<string, unknown>),
    ...(mark({ identifier_value, country, region, city, url_tags, metadata }, true) as Record<string, unknown>),
  }
}

function mark(raw: unknown, tainted: boolean): unknown {
  if (typeof raw === 'string') return tainted ? untrusted(raw) : raw
  if (Array.isArray(raw)) return raw.map((value) => mark(value, tainted))
  if (!raw || typeof raw !== 'object') return raw
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).map(([key, value]) => [key, mark(value, tainted || PARTICIPANT_TEXT_FIELDS.has(key))])
  )
}
