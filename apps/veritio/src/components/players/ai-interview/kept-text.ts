import type { SentStep } from './conversation'

/** What someone typed or sent before the server confirmed it. */
export interface Kept {
  draft: string
  sent: SentStep | null
}

/** Lives in this browser, so a reload or a closed tab loses nothing. */
export interface KeptText {
  read: (interviewId: string) => Kept | null
  write: (interviewId: string, kept: Kept) => void
  clear: (interviewId: string) => void
}

const keyOf = (interviewId: string) => `interview_text_${interviewId}`

/** Storage can be full or switched off. The interview then goes on without it. */
export const keptInBrowser: KeptText = {
  read: (interviewId) => {
    try {
      return JSON.parse(localStorage.getItem(keyOf(interviewId)) ?? 'null') as Kept | null
    } catch {
      return null
    }
  },
  write: (interviewId, kept) => {
    try {
      if (kept.draft || kept.sent) localStorage.setItem(keyOf(interviewId), JSON.stringify(kept))
      else localStorage.removeItem(keyOf(interviewId))
    } catch {
      // The text is still on the screen.
    }
  },
  clear: (interviewId) => {
    try {
      localStorage.removeItem(keyOf(interviewId))
    } catch {
      // There was nothing to clear.
    }
  },
}

/** A test starts from the beginning after a reload, so there is nothing to come back to. */
export const keptNowhere: KeptText = { read: () => null, write: () => {}, clear: () => {} }
