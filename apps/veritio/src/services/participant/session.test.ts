import { describe, expect, it, vi } from 'vitest'
import { createParticipant } from './session'

vi.mock('../entitlements-service', () => ({ getStudyResponseCap: async () => Infinity }))

function studyWith(study: Record<string, unknown>) {
  const insert = vi.fn()
  const from = (table: string) => {
    const query: any = { select: () => query, or: () => query, eq: () => query }
    query.insert = (row: unknown) => (insert(row), query)
    query.single = async () => ({ data: table === 'studies' ? { id: 's1', status: 'active', organization_id: 'o1', password: 'river', ...study } : { id: 'p1', session_token: 'token' }, error: null })
    return query
  }
  return { supabase: { from } as never, insert }
}

describe('taking part in a study with a password', () => {
  it.each([undefined, '', 'lake'])('needs the right one for an interview, not %j', async (password) => {
    const { supabase, insert } = studyWith({ study_type: 'ai_interview' })
    expect((await createParticipant(supabase, 'abc', { password })).error?.message).toBe('Incorrect password')
    expect(insert).not.toHaveBeenCalled()
  })

  it('works with the right one, or when there is none', async () => {
    expect((await createParticipant(studyWith({ study_type: 'ai_interview' }).supabase, 'abc', { password: 'river' })).error).toBeNull()
    expect((await createParticipant(studyWith({ study_type: 'ai_interview', password: null }).supabase, 'abc')).error).toBeNull()
  })

  it('is checked with the study for the other types', async () => {
    expect((await createParticipant(studyWith({ study_type: 'survey' }).supabase, 'abc')).error).toBeNull()
  })
})
