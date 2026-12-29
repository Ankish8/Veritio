/** A text without its HTML tags, on one line. For files and the AI model. Never show the result as HTML. */
export function plainText(html: string): string {
  const [start, ...parts] = html.split('<')
  // Without a ">" after it, "<" is not the start of a tag.
  const texts = parts.map((part) => (part.includes('>') ? part.slice(part.indexOf('>') + 1) : `<${part}`))
  return [start, ...texts].join('').replace(/\s+/g, ' ').trim()
}
