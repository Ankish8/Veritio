import { emptyGuide, guideDraftSchema, readyGuide, type GuideDraft } from '@veritio/interview-engine'
import { canUseInterviews } from './access'
import { interviewTable, type Supabase } from './tables'
import type { InterviewSummary } from '../../lib/ai-interview/types'

/** An empty guide when none was saved yet. */
export async function getGuide(supabase: Supabase, studyId: string): Promise<GuideDraft> {
  const { data, error } = await interviewTable(supabase, 'interview_guides').select('guide').eq('study_id', studyId).maybeSingle()
  if (error) throw new Error(`Could not load the interview guide: ${error.message}`)
  return data ? guideDraftSchema.parse(data.guide) : emptyGuide()
}

export async function saveGuide(supabase: Supabase, studyId: string, guide: GuideDraft): Promise<void> {
  const { error } = await interviewTable(supabase, 'interview_guides').upsert({
    study_id: studyId,
    guide,
    updated_at: new Date().toISOString(),
  })
  if (error) throw new Error(`Could not save the interview guide: ${error.message}`)
}

/** For a duplicated study. Returns the number of questions. */
export async function copyGuide(supabase: Supabase, fromStudyId: string, toStudyId: string): Promise<number> {
  const guide = await getGuide(supabase, fromStudyId)
  if (guide.goal || guide.questions.length > 0) await saveGuide(supabase, toStudyId, guide)
  return guide.questions.length
}

/**
 * The little that participants' browsers need before the interview starts.
 * Null when nobody can be interviewed. A preview also works with an unfinished guide.
 */
export async function getInterviewSummary(
  supabase: Supabase,
  study: { id: string; ownerId: string | null },
  preview = false
): Promise<InterviewSummary | null> {
  const [guide, allowed] = await Promise.all([getGuide(supabase, study.id), canUseInterviews(study.ownerId)])
  const ready = readyGuide(guide) !== null
  return allowed && (ready || preview) ? { minutes: guide.minutes, language: guide.language, ready } : null
}
