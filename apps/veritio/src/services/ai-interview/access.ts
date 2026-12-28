import { isFeatureEnabledFor } from '../feature-flag-service'
import { InterviewError } from './errors'
import type { Supabase } from './tables'

/** Interviews run on Veritio's own AI key, so only accounts that were let in can use them. See /admin/feature-flags. */
export async function canUseInterviews(userId: string | null): Promise<boolean> {
  return userId !== null && isFeatureEnabledFor('ai_interview', userId)
}

/** Interviews cost the study's owner, so it is their account that counts, also when a colleague tries one out. */
export async function requireInterviewStudy(supabase: Supabase, studyId: string): Promise<{ isOpen: boolean }> {
  const { data: study, error } = await supabase.from('studies').select('user_id, study_type, status').eq('id', studyId).maybeSingle()
  if (error) throw new Error(`Could not load the study: ${error.message}`)
  if (study?.study_type !== 'ai_interview' || !(await canUseInterviews(study.user_id))) {
    throw new InterviewError('not_available')
  }
  return { isOpen: study.status === 'active' }
}
