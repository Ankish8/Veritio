import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@veritio/study-types'
import type { SessionResult, ServiceResult, StudyStatusForError } from './types'
import { getStudyStatusErrorMessage } from './types'
import { getStudyResponseCap } from '../entitlements-service'

type SupabaseClientType = SupabaseClient<Database>

export interface BrowserData {
  browser: string
  operatingSystem: string
  deviceType: 'Desktop' | 'Mobile' | 'Tablet'
  language: string
  timeZone: string
  screenResolution: string
}

export interface CreateParticipantInput {
  identifierType?: 'anonymous' | 'email' | 'custom' | 'demographic_profile'
  identifierValue?: string | null
  country?: string | null
  region?: string | null
  city?: string | null
  urlTags?: Record<string, string> | null
  browserData?: BrowserData | null
  password?: string | null
}

export async function createParticipant(
  supabase: SupabaseClientType,
  shareCodeOrSlug: string,
  input?: CreateParticipantInput
): Promise<ServiceResult<SessionResult>> {
  const { data: study, error: studyError } = await supabase
    .from('studies')
    .select('id, status, organization_id, study_type, password')
    .or(`share_code.eq.${shareCodeOrSlug},url_slug.eq.${shareCodeOrSlug}`)
    .single()

  if (studyError || !study) {
    return { data: null, error: new Error('Study not found') }
  }

  if (study.status !== 'active') {
    const errorMessage = getStudyStatusErrorMessage(study.status as StudyStatusForError)
    return { data: null, error: new Error(errorMessage) }
  }

  // The content of the other types comes with the study, which asks for the password itself.
  if (study.study_type === 'ai_interview' && study.password && study.password !== input?.password) {
    return { data: null, error: new Error('Incorrect password') }
  }

  // Plan gate: enforce the per-study response cap.
  const orgId = (study as { organization_id?: string }).organization_id
  if (orgId) {
    const cap = await getStudyResponseCap(supabase, orgId)
    if (cap !== Infinity) {
      const { count } = await supabase
        .from('participants')
        .select('*', { count: 'exact', head: true })
        .eq('study_id', study.id)
        .eq('status', 'completed')
      if ((count ?? 0) >= cap) {
        return { data: null, error: new Error('This study has reached its response limit') }
      }
    }
  }

  const metadata = input?.browserData ? { browserData: input.browserData } : null

  const { data: participant, error } = await supabase
    .from('participants')
    .insert({
      study_id: study.id,
      status: 'in_progress',
      identifier_type: input?.identifierType || 'anonymous',
      identifier_value: input?.identifierValue || null,
      country: input?.country || null,
      region: input?.region || null,
      city: input?.city || null,
      url_tags: input?.urlTags || null,
      metadata,
    } as any) // Type assertion needed until types are regenerated
    .select()
    .single()

  if (error) {
    return { data: null, error: new Error('Failed to start session') }
  }

  if (!participant.session_token) {
    return { data: null, error: new Error('Failed to generate session token') }
  }

  return {
    data: {
      sessionToken: participant.session_token,
      participantId: participant.id,
      studyId: study.id,
    },
    error: null,
  }
}
