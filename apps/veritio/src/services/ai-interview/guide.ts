import { emptyGuide, guideDraftSchema, interviewGuideSchema, readyGuide, type GuideDraft, type InterviewGuide } from '@veritio/interview-engine'
import { canUseInterviews, requireInterviewStudy } from './access'
import { reachedLimit } from './closing'
import { InterviewError } from './errors'
import { unfinishedGuide } from '../assistant/interview-setup'
import { interviewTable, type Supabase } from './tables'
import type { InterviewSummary } from '../../lib/ai-interview/types'

/** The guide as the builder shows it. An empty one when none was saved yet. */
export async function getGuide(supabase: Supabase, studyId: string): Promise<GuideDraft> {
  const { data, error } = await interviewTable(supabase, 'interview_guides').select('guide').eq('study_id', studyId).maybeSingle()
  if (error) throw new Error(`Could not load the interview guide: ${error.message}`)
  return data ? guideDraftSchema.parse(data.guide) : emptyGuide()
}

/** What people are interviewed with: the last version without gaps, so editing a live study never shuts anyone out. */
export async function getFinishedGuide(supabase: Supabase, studyId: string): Promise<InterviewGuide | null> {
  const { data, error } = await interviewTable(supabase, 'interview_guides').select('finished_guide').eq('study_id', studyId).maybeSingle()
  if (error) throw new Error(`Could not load the interview guide: ${error.message}`)
  return data?.finished_guide ? interviewGuideSchema.parse(data.finished_guide) : null
}

export async function saveGuide(supabase: Supabase, studyId: string, guide: GuideDraft): Promise<void> {
  const finished = readyGuide(guide)
  const { error } = await interviewTable(supabase, 'interview_guides').upsert({
    study_id: studyId,
    guide,
    ...(finished && { finished_guide: finished }),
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

/** Stops a launch when nobody could take part: the owner was not let in, the guide has gaps, or a limit is reached. */
export async function requireLaunchableInterview(supabase: Supabase, studyId: string): Promise<void> {
  await requireInterviewStudy(supabase, studyId)
  const problem = unfinishedGuide(await getGuide(supabase, studyId)) ?? (await reachedLimit(supabase, studyId))
  if (problem) throw new InterviewError('not_ready', problem)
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
  const [guide, allowed] = await Promise.all([
    preview ? getGuide(supabase, study.id) : getFinishedGuide(supabase, study.id),
    canUseInterviews(study.ownerId),
  ])
  if (!guide || !allowed) return null
  return { minutes: guide.minutes, language: guide.language, ready: !preview || readyGuide(guide) !== null }
}
