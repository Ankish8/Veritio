/** Finding words in answers, however they were typed. */

/** Phones type ’ where a keyboard types '. The same goes for accents and capitals. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/\s/g, ' ')
    .toLowerCase()
}

export function foldQuery(query: string): string {
  return fold(query.trim()).replace(/ +/g, ' ')
}

export type Range = [start: number, end: number]

/** Where the words are in the text as it was written. */
export function findHits(text: string, query: string): Range[] {
  const wanted = foldQuery(query)
  if (!wanted) return []

  let folded = ''
  const origin: number[] = []
  let position = 0
  for (const char of text) {
    const plain = fold(char)
    for (let i = 0; i < plain.length; i++) origin.push(position)
    folded += plain
    position += char.length
  }

  const hits: Range[] = []
  for (let at = folded.indexOf(wanted); at !== -1; at = folded.indexOf(wanted, at + wanted.length)) {
    const last = origin[at + wanted.length - 1]
    hits.push([origin[at], endOfLetter(text, last + String.fromCodePoint(text.codePointAt(last)!).length)])
  }
  return hits
}

/** Vowel signs and accents stay with their letter. */
function endOfLetter(text: string, end: number): number {
  while (end < text.length && /^\p{M}/u.test(text.slice(end, end + 2))) end++
  return end
}

export function splitByHits(text: string, query: string): Array<{ text: string; hit: boolean }> {
  const pieces: Array<{ text: string; hit: boolean }> = []
  let done = 0
  for (const [start, end] of findHits(text, query)) {
    if (start < done) continue
    if (start > done) pieces.push({ text: text.slice(done, start), hit: false })
    pieces.push({ text: text.slice(start, end), hit: true })
    done = end
  }
  if (done < text.length) pieces.push({ text: text.slice(done), hit: false })
  return pieces
}

const SHORT = 420
/** Not worth a click to see. */
const REST = 120
const BEFORE_HIT = 120

export interface Excerpt {
  text: string
  cutBefore: boolean
  cutAfter: boolean
}

/** The start of a long text, or the part around the first hit when that comes later. */
export function excerpt(text: string, query = ''): Excerpt {
  if (text.length <= SHORT + REST) return { text, cutBefore: false, cutAfter: false }
  const hit = query ? findHits(text, query)[0] : undefined
  const start = hit && hit[1] > SHORT ? wordBreak(text, hit[0] - BEFORE_HIT) : 0
  const end = text.length - start <= SHORT + REST ? text.length : wordBreak(text, start + SHORT)
  return { text: text.slice(start, end).trim(), cutBefore: start > 0, cutAfter: end < text.length }
}

/** The nearest space before a position, unless someone wrote without spaces. */
function wordBreak(text: string, position: number): number {
  const space = Math.max(text.lastIndexOf(' ', position), text.lastIndexOf('\n', position))
  if (position - space <= 40) return space
  return endOfLetter(text, /^[\uDC00-\uDFFF]/.test(text.slice(position)) ? position + 1 : position)
}
