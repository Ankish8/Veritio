import type { WelcomeSettings } from '@veritio/study-types/study-flow-types'

interface StudyNotes {
  study_type: string
  settings?: unknown
  description?: string | null
  purpose?: string | null
  participant_requirements?: string | null
}

/**
 * In these fields, researchers write what they hope to learn. That would change
 * what people say in an interview, so it only leaves the server when the
 * researcher put it on the welcome page.
 */
export function withoutPrivateNotes<T extends StudyNotes>(study: T): T {
  if (study.study_type !== 'ai_interview') return study
  const settings = study.settings as { studyFlow?: { welcome?: Partial<WelcomeSettings> } } | null | undefined
  const shows = settings?.studyFlow?.welcome
  return {
    ...study,
    description: shows?.includeDescription ? study.description : null,
    purpose: shows?.includePurpose ? study.purpose : null,
    participant_requirements: shows?.includeParticipantRequirements ? study.participant_requirements : null,
  }
}
