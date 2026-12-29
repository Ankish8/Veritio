import { emptyGuide, guideProblems, type DraftQuestion, type GuideProblem } from '@veritio/interview-engine'

/** The engine looks at whole guides, so it gets one with only this question. */
export function questionProblems(question: DraftQuestion): GuideProblem[] {
  return guideProblems({ ...emptyGuide(), questions: [question] }).filter(({ questionId }) => questionId === question.id)
}

export function isBlank({ ask, covers, show }: DraftQuestion): boolean {
  return !ask.trim() && !show && covers.every((cover) => !cover.trim())
}

const LIST_MARK = /^\s*(?:[-*•–]|\d{1,2}[.)])\s+/

/** People paste lists. Each line becomes a point of its own, without its bullet or number. */
export function pastedPoints(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARK, '').trim())
    .filter(Boolean)
}

/** Adds the https:// that people leave out. Anything that isn't clearly an address stays as it is. */
export function completeAddress(text: string): string {
  const address = text.trim()
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(address)
  return !hasScheme && /^[^\s/]+\.[^\s/]{2,}/.test(address) ? `https://${address}` : address
}
