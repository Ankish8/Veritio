import { CLOSING_ID, type GuideDraft } from '@veritio/interview-engine'

/** What the team calls a question: its place in the guide as it is now, so that it is the same in every interview. */
export function questionName(id: string, guide: Pick<GuideDraft, 'questions'>): string {
  if (id === CLOSING_ID) return 'Closing question'
  const index = guide.questions.findIndex((question) => question.id === id)
  return index === -1 ? 'Removed question' : `Question ${index + 1}`
}
