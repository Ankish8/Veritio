import { MAX_PARTICIPANTS_LIMIT, getDefaultClosingRule } from '../../lib/retention-policy'
import { toJson } from '../../lib/supabase/json-utils'
import { scheduleEvent } from '../scheduler-service'
import type { Study } from '../types'
import type { Supabase } from './tables'

interface ClosingRule {
  type?: string
  closeDate?: string | null
  maxParticipants?: number | null
}

/**
 * Every interview costs money, so a launched study always ends by itself. Settings show both limits
 * from the start, but only save them once someone changes one.
 */
export async function keepClosingLimits(supabase: Supabase, study: Study): Promise<Study> {
  const rule = study.closing_rule as ClosingRule | null
  if (study.study_type !== 'ai_interview' || !study.launched_at || (rule?.closeDate && rule.maxParticipants)) return study

  const byDefault = getDefaultClosingRule()
  const closeDate = rule?.closeDate || byDefault.closeDate
  const maxParticipants = rule?.maxParticipants || byDefault.maxParticipants
  try {
    await scheduleEvent({ topic: 'study-auto-close', data: { studyId: study.id, reason: 'date' }, scheduledFor: new Date(closeDate), jobId: `study-close-${study.id}` })
    const { data, error } = await supabase
      .from('studies')
      .update({ closing_rule: toJson({ ...rule, type: 'both', closeDate, maxParticipants }) })
      .eq('id', study.id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data
  } catch (error) {
    // The study itself was saved. The next change to it tries again.
    console.error('Could not store when an interview study closes', { studyId: study.id, error })
    return study
  }
}

/**
 * The rule to store when someone saves a study. A builder that was open during the launch doesn't know the limits
 * stored then, and sends a rule without them: they stay as they are.
 */
export async function withStoredLimits(supabase: Supabase, studyId: string, sent: ClosingRule): Promise<ClosingRule> {
  if (sent.closeDate && sent.maxParticipants) return sent
  const { data: study, error } = await supabase.from('studies').select('study_type, launched_at, closing_rule').eq('id', studyId).maybeSingle()
  if (error) throw new Error(`Could not load the study: ${error.message}`)
  if (study?.study_type !== 'ai_interview' || !study.launched_at) return sent
  const stored = study.closing_rule as ClosingRule | null
  return { ...sent, type: 'both', closeDate: sent.closeDate || stored?.closeDate, maxParticipants: sent.maxParticipants || stored?.maxParticipants }
}

/** Why a study would close again as soon as it is opened, or null. */
export async function reachedLimit(supabase: Supabase, studyId: string): Promise<string | null> {
  const { data: study } = await supabase.from('studies').select('closing_rule').eq('id', studyId).maybeSingle()
  const { closeDate, maxParticipants } = (study?.closing_rule ?? {}) as ClosingRule
  if (closeDate && new Date(closeDate) <= new Date()) {
    return 'The close date of this study has passed. Choose a new one in its Settings first.'
  }
  if (!maxParticipants) return null

  const { count } = await supabase
    .from('participants')
    .select('id', { count: 'exact', head: true })
    .eq('study_id', studyId)
    .eq('status', 'completed')
  if ((count ?? 0) < maxParticipants) return null
  return maxParticipants < MAX_PARTICIPANTS_LIMIT
    ? `This study has reached its limit of ${maxParticipants} participant${maxParticipants === 1 ? '' : 's'}. Raise the limit in its Settings first.`
    : `This study has reached ${maxParticipants} participants, the most it can have. Duplicate it to interview more people.`
}
