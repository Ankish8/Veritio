/** Small text helpers that treat English and Hindi alike. */

/** Lower case, letters and digits only. NFC makes the two spellings of ढ़ equal. */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
}

export function wordsOf(text: string): string[] {
  const normalized = normalize(text)
  return normalized ? normalized.split(' ') : []
}

export function countWords(text: string): number {
  return wordsOf(text).length
}

/** Ignores case and treats both spellings of ढ़ alike. */
export function unicode(pattern: string): RegExp {
  return new RegExp(pattern.normalize('NFC'), 'iu')
}

/** A pattern that matches whole words, also in Hindi, where \b does not work. */
export function wholeWords(...alternatives: string[]): RegExp {
  return unicode(`(?<![\\p{L}\\p{M}\\p{N}])(?:${alternatives.join('|')})(?![\\p{L}\\p{M}\\p{N}])`)
}

/** 1 when two texts use the same words, 0 when they share none. */
export function similarity(a: string, b: string): number {
  const first = new Set(wordsOf(a))
  const second = new Set(wordsOf(b))
  if (first.size === 0 || second.size === 0) return 0
  const shared = [...first].filter((word) => second.has(word)).length
  return shared / (first.size + second.size - shared)
}

/** Every run of `length` words that appears in both texts. */
export function sharedRuns(a: string, b: string, length: number): string[] {
  const words = wordsOf(a)
  const other = ` ${normalize(b)} `
  return words
    .map((_, i) => words.slice(i, i + length))
    .filter((run) => run.length === length)
    .map((run) => run.join(' '))
    .filter((run) => other.includes(` ${run} `))
}

/**
 * Splits after a full stop or question mark, but not in "Rs. 500", "Dr. Mehta" or
 * "5 p.m. that day". Looks for the space first, which keeps long texts fast.
 */
export function splitSentences(text: string): string[] {
  const end = /(?=\s)(?:(?<=[!?？؟।]["'”’)]*)\s+|(?<=\.["'”’)]*)(?<!(?:^|\s)(?:[DMdm]rs?|[Mm]s|[Pp]rof|[Ss]t|vs|[Ee]\.g|[Ii]\.e|डॉ|श्री|रु)\.)\s+(?![\da-z]))/u
  return text.split(end)
}

export function endsWithQuestion(text: string): boolean {
  return /[?？؟]["'”’)]*$/.test(text.trim())
}

/** Models sometimes leave out the last one. */
export function withFullStop(text: string): string {
  if (/[.!?।…]["'”’)]*$/.test(text)) return text
  return `${text}${/\p{Script=Devanagari}$/u.test(text) ? '।' : '.'}`
}

/** Cuts long text in the middle: people often get to the point at the end. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text
  const half = Math.floor((max - 5) / 2)
  return `${text.slice(0, half).trimEnd()} ... ${text.slice(-half).trimStart()}`
}
