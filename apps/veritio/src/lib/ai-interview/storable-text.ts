/** Without what no database can keep: zero characters, and half an emoji from a text that was cut inside one. */
export function storableText(text: string): string {
  return text.replaceAll('\u0000', '').replace(/\p{Surrogate}/gu, '')
}
