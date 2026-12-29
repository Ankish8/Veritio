import { splitByHits } from './search'

/** The text with the searched words marked. */
export function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query) return text
  return splitByHits(text, query).map(({ text: piece, hit }, index) =>
    hit ? <mark key={index} className="rounded bg-yellow-200 px-0.5 text-inherit dark:bg-yellow-900">{piece}</mark> : piece
  )
}
