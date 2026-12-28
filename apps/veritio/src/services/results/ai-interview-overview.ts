import type { SupabaseClient } from '@supabase/supabase-js'
import type { GuideDraft, Turn } from '@veritio/interview-engine'
import { getFinishedGuide, getGuide } from '../ai-interview/guide'
import { interviewTable, type Supabase } from '../ai-interview/tables'
import { interviewMetrics, toInterviewResult, withOverLimit, type InterviewMetrics, type InterviewResult, type InterviewSessionRow } from './ai-interview'
import { createResultsService, type BaseStudyMetadata } from './base-results-service'
import type { ServiceResult } from './types'

/** Transcripts included. For the study's team only: a public page must leave out `guide` and `interviews`. */
export interface InterviewOverviewData {
  study: BaseStudyMetadata & { study_type: 'ai_interview'; status: string; share_code: string }
  /** What people are interviewed with, not what is being written in the builder right now. */
  guide: GuideDraft
  interviews: InterviewResult[]
  participants: any[]
  metrics: InterviewMetrics
  flowQuestions: any[]
  flowResponses: any[]
}

const PAGE_SIZE = 1000
const SESSION_COLUMNS = 'id, participant_id, status, end_reason, guide, state, active_ms, started_at, last_activity_at, ended_at'
const TURN_COLUMNS = 'id, session_id, position, role, kind, question_id, text, at_ms'

type TurnRow = { id: string; session_id: string; position: number; question_id: string | null; at_ms: number } & Pick<Turn, 'role' | 'kind' | 'text'>

const service = createResultsService({
  studyType: 'ai_interview',
  fetchSmallTables: async (supabase, studyId) => ({ guide: (await getFinishedGuide(supabase, studyId)) ?? (await getGuide(supabase, studyId)) }),
  fetchLargeTables: async (supabase, studyId) => ({ responses: await loadInterviews(supabase, studyId) }),
  // Counted below, where we know who belongs to which interview.
  computeAnalysis: async () => null,
})

export async function getInterviewOverview(supabase: SupabaseClient, studyId: string): Promise<ServiceResult<InterviewOverviewData>> {
  try {
    const { data, error } = await service.getOverview(supabase, studyId)
    if (!data) return { data: null, error }
    const { study, guide, responses, flowQuestions, flowResponses } = data as typeof data & { responses: InterviewResult[] }
    const everyone = data.participants as Array<{ id: string; status: string | null }>
    // Both are loaded at the same time, and someone may start in between.
    const known = new Set(everyone.map(({ id }) => id))
    const interviews = responses.filter(({ participantId }) => known.has(participantId))
    const participants = withOverLimit(everyone, interviews)
    return {
      data: { study: study as InterviewOverviewData['study'], guide, interviews, participants, metrics: interviewMetrics(interviews, participants), flowQuestions, flowResponses },
      error: null,
    }
  } catch (error) {
    return { data: null, error: error instanceof Error ? error : new Error('Could not load the interviews') }
  }
}

/** Newest first, without the ones where someone from the team was trying it out. */
async function loadInterviews(supabase: Supabase, studyId: string): Promise<InterviewResult[]> {
  const [sessions, turns] = await Promise.all([
    loadAll<InterviewSessionRow>((from, to) =>
      interviewTable(supabase, 'interview_sessions').select(SESSION_COLUMNS).eq('study_id', studyId).not('participant_id', 'is', null).order('started_at', { ascending: false }).order('id').range(from, to)
    ),
    loadAll<TurnRow>((from, to) => interviewTable(supabase, 'interview_turns').select(TURN_COLUMNS).eq('study_id', studyId).order('id').range(from, to)),
  ])

  const bySession = new Map<string, TurnRow[]>()
  for (const turn of turns) bySession.set(turn.session_id, [...(bySession.get(turn.session_id) ?? []), turn])
  return sessions.map((session) =>
    toInterviewResult(
      session,
      (bySession.get(session.id) ?? [])
        .sort((a, b) => a.position - b.position)
        .map(({ role, kind, text, question_id, at_ms }) => ({ role, kind, text, questionId: question_id, atMs: at_ms }))
    )
  )
}

/** Fails when a page is missing: half a transcript is worse than an error. */
export async function loadAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw new Error(`Could not load the interviews: ${error.message}`)
    rows.push(...((data ?? []) as T[]))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}
