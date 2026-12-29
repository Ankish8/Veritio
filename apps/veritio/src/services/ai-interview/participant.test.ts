import { describe, expect, it } from 'vitest'
import { requireParticipant } from './participant'

type Reply = { data: unknown; error: { code?: string; message: string } | null }
const STUDY: Reply = { data: { id: 's1', status: 'active', study_type: 'ai_interview' }, error: null }
const PERSON: Reply = { data: { id: 'p1', status: 'in_progress' }, error: null }
const NO_ROW: Reply = { data: null, error: { code: 'PGRST116', message: 'no rows' } }
const DOWN: Reply = { data: null, error: { message: 'connection lost' } }

function ask(studies: Reply, participants: Reply) {
  const from = (table: string) => {
    const query: any = { select: () => query, or: () => query, eq: () => query, single: async () => (table === 'studies' ? studies : participants) }
    return query
  }
  return requireParticipant({ from } as never, { pathParams: { shareCode: 'abc' } } as never, 'token')
}

describe('who is taking part', () => {
  it('is known by the study and the session', async () => {
    expect(await ask(STUDY, PERSON)).toEqual({ studyId: 's1', participantId: 'p1', shareCode: 'abc' })
  })

  it.each([
    ['the study is missing', NO_ROW, PERSON],
    ['the session is missing', STUDY, NO_ROW],
    ['it is another study type', { data: { id: 's1', status: 'active', study_type: 'survey' }, error: null }, PERSON],
  ])('starts over when %s', async (_, studies, participants) => {
    await expect(ask(studies, participants)).rejects.toMatchObject({ code: 'no_session' })
  })

  // Starting over would create a second participant and lose the interview.
  it.each([
    ['the study', DOWN, PERSON],
    ['the session', STUDY, DOWN],
  ])('tries again when the database does not answer about %s', async (_, studies, participants) => {
    await expect(ask(studies, participants)).rejects.toMatchObject({ code: 'not_saved' })
  })
})
