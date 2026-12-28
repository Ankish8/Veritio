/** Runs written interviews: loads what was said, lets the interviewer decide, and saves the step. */

import { advance, readyGuide, startInterview, type InterviewEvent, type InterviewGuide, type InterviewState, type ModelCall, type Turn } from '@veritio/interview-engine'
import { markParticipantCompleted, type SubmissionLogger } from '../participant/submissions/verification'
import { InterviewError } from './errors'
import { getFinishedGuide, getGuide } from './guide'
import { countTokens, mayAskModel, type AiBudget } from './limits'
import { interviewModel, noModel, type InterviewModel } from './model'
import { interviewRpc, interviewTable, loadAll, type Supabase } from './tables'
import { viewOf, viewOnReturn } from './view'
import type { InterviewView, ParticipantEvent, StepResult } from '../../lib/ai-interview/types'

/** After a break this long, the interviewer welcomes them back and repeats the question. */
const AWAY_MS = 10 * 60_000

/** A participant, or a team member trying it out. Tests never count as results. */
export type Interviewee = { participantId: string } | { testedBy: string }

/** What the other study types send when they submit. Kept until the interview ends. */
export interface SubmissionDetails {
  demographicData?: Record<string, unknown> | null
  cookieId?: string | null
  fingerprintHash?: string | null
  fingerprintConfidence?: number | null
}

export interface InterviewSession {
  id: string
  study_id: string
  participant_id: string | null
  guide: InterviewGuide
  state: InterviewState
  revision: number
  details: SubmissionDetails
}

/** The session, when this step was the one that completed the participant. */
export type Completed = InterviewSession | null

export const SESSION_COLUMNS = 'id, study_id, participant_id, guide, state, revision, details'

/** A participant has one interview at most. Someone who tries it out can have many, so say which. */
export async function findInterview(
  supabase: Supabase,
  studyId: string,
  who: { participantId: string } | { testedBy: string; interviewId: string }
): Promise<InterviewSession | null> {
  let query = interviewTable(supabase, 'interview_sessions').select(SESSION_COLUMNS).eq('study_id', studyId)
  query = 'participantId' in who ? query.eq('participant_id', who.participantId) : query.eq('tested_by', who.testedBy).eq('id', who.interviewId)
  const { data, error } = await query.maybeSingle()
  if (error) throw new Error(`Could not load the interview: ${error.message}`)
  return data as InterviewSession | null
}

export async function newInterview(
  supabase: Supabase,
  studyId: string,
  who: Interviewee,
  consentVersion: string | null,
  details: SubmissionDetails
): Promise<InterviewView> {
  const guide = 'testedBy' in who ? readyGuide(await getGuide(supabase, studyId)) : await getFinishedGuide(supabase, studyId)
  if (!guide) throw new InterviewError('not_ready')

  const { state, turns } = startInterview(guide, 'text', Date.now())
  const { data: id, error } = await interviewRpc(supabase, 'start_interview', {
    p_study_id: studyId,
    p_participant_id: 'participantId' in who ? who.participantId : null,
    p_tested_by: 'testedBy' in who ? who.testedBy : null,
    p_guide: guide,
    p_state: state,
    p_turns: turns,
    p_consent_version: consentVersion,
    p_details: details,
    p_model: interviewModel().name,
  })
  if (error || !id) throw new Error(`Could not start the interview: ${error?.message ?? 'nothing was saved'}`)

  // Two tabs can start at the same moment. Both then carry on with the interview that came first.
  return viewOf(await loadInterview(supabase, id), await turnsOf(supabase, id))
}

/** For someone who reloads the page or comes back later. */
export async function resumeInterview(
  supabase: Supabase,
  session: InterviewSession,
  logger?: SubmissionLogger
): Promise<{ view: InterviewView; completed: Completed }> {
  const { state } = session
  if (state.status !== 'ended' && Date.now() - state.lastEventAt > AWAY_MS) {
    const { view, completed } = await take(supabase, session, session.revision, { type: 'resume' }, 0, logger)
    return { view: viewOnReturn(view), completed }
  }
  const turns = await turnsOf(supabase, session.id)
  return { view: viewOnReturn(viewOf(session, turns)), completed: await completeIfEnded(supabase, session, turns, logger) }
}

export async function takeStep(
  supabase: Supabase,
  session: InterviewSession,
  step: { revision: number; event: ParticipantEvent; seen: number },
  logger?: SubmissionLogger
): Promise<{ view: StepResult; completed: Completed }> {
  return take(supabase, session, step.revision, step.event, step.seen, logger)
}

async function take(
  supabase: Supabase,
  session: InterviewSession,
  revision: number,
  event: InterviewEvent,
  seen: number,
  logger?: SubmissionLogger
): Promise<{ view: StepResult; completed: Completed }> {
  const earlier = await turnsOf(supabase, session.id)
  if (session.state.status === 'ended' || session.revision !== revision) {
    return {
      view: { ...viewOf(session, earlier, seen), applied: false },
      completed: await completeIfEnded(supabase, session, earlier, logger),
    }
  }

  const { complete, completeSafety, usage, budget } = await modelFor(session.study_id, logger)
  const { state, turns } = await advance({ guide: session.guide, state: session.state, turns: earlier, event, now: Date.now(), complete, completeSafety })
  await countTokens(budget, session.study_id, usage.inputTokens + usage.outputTokens)
  const { data: saved, error } = await interviewRpc(supabase, 'record_interview_step', {
    p_session_id: session.id,
    p_expected_revision: revision,
    p_state: state,
    p_turns: turns,
    p_input_tokens: usage.inputTokens,
    p_output_tokens: usage.outputTokens,
  })
  if (error) {
    logger?.error('Could not save an interview step', { interviewId: session.id, error: error.message })
    throw new InterviewError('not_saved')
  }
  if (!saved) {
    // Another tab, or a second click, got there first.
    const current = await loadInterview(supabase, session.id)
    return { view: { ...viewOf(current, await turnsOf(supabase, session.id), seen), applied: false }, completed: null }
  }

  const next = { ...session, state, revision: state.revision }
  const all = [...earlier, ...turns]
  return { view: { ...viewOf(next, all, seen), applied: true }, completed: await completeIfEnded(supabase, next, all, logger) }
}

/** Once a study has used up its AI for the day, the model is only asked whether someone may need help. */
async function modelFor(
  studyId: string,
  logger?: SubmissionLogger
): Promise<Pick<InterviewModel, 'complete' | 'usage'> & { completeSafety: ModelCall; budget: AiBudget }> {
  const { complete, usage } = interviewModel()
  if (await mayAskModel('interview-ai-study', studyId)) return { complete, completeSafety: complete, usage, budget: 'interview-ai-study' }

  logger?.warn('A study has used up its AI for today, so its interviews go on without follow-ups', { studyId })
  const { complete: refuse } = noModel('The study has used up its AI for today')
  const completeSafety = (await mayAskModel('interview-ai-safety', studyId)) ? complete : refuse
  return { complete: refuse, completeSafety, usage, budget: 'interview-ai-safety' }
}

/**
 * Happens on the server at the last step, so closing the tab right after it
 * loses nothing. Safe to repeat: a participant completes only once.
 */
export async function completeIfEnded(supabase: Supabase, session: InterviewSession, turns: readonly Turn[], logger?: SubmissionLogger): Promise<Completed> {
  if (session.state.status !== 'ended' || !session.participant_id) return null

  // Someone who left without a single answer gave no response.
  if (!turns.some(({ role }) => role === 'participant')) {
    await supabase
      .from('participants')
      .update({ status: 'abandoned', completed_at: new Date().toISOString() })
      .eq('id', session.participant_id)
      .eq('status', 'in_progress')
    return null
  }

  const { demographicData } = session.details
  const { outcome } = await markParticipantCompleted(
    supabase,
    session.participant_id,
    demographicData ? { demographic_data: demographicData } : undefined,
    logger,
    session.study_id
  )
  if (outcome === 'failed' || outcome === 'not_found') throw new InterviewError('not_saved')
  return outcome === 'completed' ? session : null
}

/** The same as in the browser, which keeps someone's place for this long. */
const COME_BACK_WITHIN_MS = 7 * 24 * 60 * 60_000

/** Participants who left their interview unfinished and can still come back to it. */
export async function participantsWithOpenInterviews(supabase: Supabase): Promise<Set<string>> {
  const since = new Date(Date.now() - COME_BACK_WITHIN_MS).toISOString()
  const open = await loadAll<{ id: string; participant_id: string }>(() =>
    interviewTable(supabase, 'interview_sessions').select('id, participant_id').neq('status', 'ended').not('participant_id', 'is', null).gte('last_activity_at', since)
  )
  return new Set(open.map(({ participant_id }) => participant_id))
}

async function loadInterview(supabase: Supabase, sessionId: string): Promise<InterviewSession> {
  const { data, error } = await interviewTable(supabase, 'interview_sessions').select(SESSION_COLUMNS).eq('id', sessionId).maybeSingle()
  if (error) throw new Error(`Could not load the interview: ${error.message}`)
  // Deleted while the AI interviewer was thinking.
  if (!data) throw new InterviewError('not_found')
  return data as InterviewSession
}

/** Everything said so far, oldest first. */
export async function turnsOf(supabase: Supabase, sessionId: string): Promise<Turn[]> {
  const { data, error } = await interviewTable(supabase, 'interview_turns')
    .select('role, kind, question_id, text, at_ms')
    .eq('session_id', sessionId)
    .order('position')
    .limit(1000)
  if (error) throw new Error(`Could not load the interview: ${error.message}`)
  return (data ?? []).map(({ role, kind, question_id, text, at_ms }) => ({ role, kind, text, questionId: question_id, atMs: at_ms }))
}
