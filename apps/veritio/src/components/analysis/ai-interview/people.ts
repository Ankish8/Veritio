/** Who is who, with the same names and numbers everywhere on the page. */

import type { Participant } from '@veritio/study-types'
import type { ParticipantDemographicData, ParticipantDisplaySettings, StudyFlowSettings } from '@veritio/study-types/study-flow-types'
import { extractDemographicsFromMetadata, resolveParticipantDisplay } from '@/lib/utils/participant-display'

export interface Person {
  id: string
  /** From 1, in the order in which they joined. */
  number: number
  name: string
  detail: string | null
  status: string | null
  demographics: ParticipantDemographicData | null
}

/** Null in an anonymous study. */
export function displaySettingsOf(studySettings: unknown): ParticipantDisplaySettings | null {
  const identifier = (studySettings as { studyFlow?: StudyFlowSettings } | null)?.studyFlow?.participantIdentifier
  if (!identifier?.type || identifier.type === 'anonymous') return null
  return identifier.displaySettings ?? { primaryField: 'fullName', secondaryField: 'email' }
}

/** Pass everyone, also the excluded, so that nobody's number changes. */
export function peopleById(participants: readonly Participant[], displaySettings: ParticipantDisplaySettings | null): Map<string, Person> {
  return new Map(
    participants.map((participant, index) => {
      const demographics = extractDemographicsFromMetadata(participant.metadata) ?? emailOnly(participant)
      const { primary, secondary } = resolveParticipantDisplay(displaySettings, { index: index + 1, demographics })
      return [participant.id, { id: participant.id, number: index + 1, name: primary, detail: secondary, status: participant.status, demographics }]
    })
  )
}

/** The rest is only saved when someone finishes, but the team has to be able to reach someone who may need help. */
function emailOnly({ identifier_value }: Participant): ParticipantDemographicData | null {
  return identifier_value?.includes('@') ? ({ email: identifier_value } as ParticipantDemographicData) : null
}
