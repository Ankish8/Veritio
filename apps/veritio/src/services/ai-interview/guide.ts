import { emptyGuide, guideDraftSchema, interviewGuideSchema, readyGuide, type GuideDraft, type InterviewGuide } from '@veritio/interview-engine'
import { canUseInterviews, requireInterviewStudy } from './access'
import { reachedLimit } from './closing'
import { InterviewError } from './errors'
import { unfinishedGuide } from '../assistant/interview-setup'
import { interviewTable, storable, type Supabase } from './tables'
import type { InterviewSummary } from '../../lib/ai-interview/types'

/** The builder saves every few seconds, also in the middle of a word. Whoever stops for this long is done with it. */
const DONE_AFTER_MS = 60_000

interface SavedGuide {
  guide: GuideDraft
  /** The last version people were interviewed with before this one was saved. */
  finished_guide: unknown
  updated_at: string
}

async function loadSaved(supabase: Supabase, studyId: string): Promise<SavedGuide | null> {
  const { data, error } = await interviewTable(supabase, 'interview_guides').select('guide, finished_guide, updated_at').eq('study_id', studyId).maybeSingle()
  if (error) throw new Error(`Could not load the interview guide: ${error.message}`)
  return data && { ...data, guide: guideDraftSchema.parse(data.guide) }
}

/** Null while it has gaps, or while someone is still writing it. */
function doneGuide({ guide, updated_at }: SavedGuide): InterviewGuide | null {
  return Date.now() - Date.parse(updated_at) >= DONE_AFTER_MS ? readyGuide(guide) : null
}

/** The guide as the builder shows it. An empty one when none was saved yet. */
export async function getGuide(supabase: Supabase, studyId: string): Promise<GuideDraft> {
  return (await loadSaved(supabase, studyId))?.guide ?? emptyGuide()
}

/**
 * What people are interviewed with: the last version without gaps that was left alone for a minute. So editing
 * a live study shuts nobody out, and nobody is asked half a question.
 */
export async function getFinishedGuide(supabase: Supabase, studyId: string): Promise<InterviewGuide | null> {
  const saved = await loadSaved(supabase, studyId)
  if (!saved) return null
  return doneGuide(saved) ?? (saved.finished_guide ? interviewGuideSchema.parse(saved.finished_guide) : null)
}

export async function saveGuide(supabase: Supabase, studyId: string, guide: GuideDraft): Promise<void> {
  const before = await loadSaved(supabase, studyId)
  const finished = before && doneGuide(before)
  const { error } = await interviewTable(supabase, 'interview_guides').upsert({
    study_id: studyId,
    guide: storable(guide),
    ...(finished && { finished_guide: finished }),
    updated_at: new Date().toISOString(),
  })
  if (error) throw new Error(`Could not save the interview guide: ${error.message}`)
}

/** At a launch, people get the guide as it is now, without the minute of waiting. */
export async function publishGuide(supabase: Supabase, studyId: string): Promise<void> {
  const finished = readyGuide(await getGuide(supabase, studyId))
  if (!finished) return
  const { error } = await interviewTable(supabase, 'interview_guides').update({ finished_guide: finished }).eq('study_id', studyId)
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
