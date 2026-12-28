import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createStudyCompletionSyncService } from './study-completion-sync'

type Row = Record<string, unknown>

/** Just enough of a database for this service: rows in memory, filtered with `eq`. */
function database(tables: Record<string, Row[]>) {
  const from = (table: string) => {
    const rows = (tables[table] ??= [])
    const filters: Array<[string, unknown]> = []
    let written: Row | null = null
    const found = () => written ?? rows.find((row) => filters.every(([column, value]) => row[column] === value)) ?? null
    const query = {
      select: () => query,
      update: () => query,
      insert: (row: Row) => {
        written = { id: `${table}-${rows.length + 1}`, ...row }
        rows.push(written)
        return query
      },
      eq: (column: string, value: unknown) => {
        filters.push([column, value])
        return query
      },
      single: async () => ({ data: found(), error: null }),
    }
    return query
  }
  return { from } as unknown as SupabaseClient
}

const completed = {
  studyId: 'study-1',
  studyOwnerId: 'user-2',
  organizationId: 'org-1',
  participantEmail: 'Lea@example.test',
  participantResponseId: 'response-1',
}

describe('syncStudyToPanel', () => {
  it('adds someone new to the panel of the organization', async () => {
    const tables: Record<string, Row[]> = {}
    const result = await createStudyCompletionSyncService(database(tables)).syncStudyToPanel(completed)

    expect(result).toMatchObject({ success: true, participantCreated: true })
    expect(tables.panel_participants).toMatchObject([{ organization_id: 'org-1', user_id: 'user-2', email: 'lea@example.test' }])
    // Finishing a study is not a yes to the panel, so the profile must not say "Consented".
    expect(tables.panel_participants[0]).not.toHaveProperty('consent_given_at')
  })

  it('finds people whom a teammate added', async () => {
    const tables: Record<string, Row[]> = {
      panel_participants: [{ id: 'panel-1', organization_id: 'org-1', user_id: 'user-1', email: 'lea@example.test', demographics: {} }],
    }
    const result = await createStudyCompletionSyncService(database(tables)).syncStudyToPanel(completed)

    expect(result).toMatchObject({ success: true, participantCreated: false, panelParticipant: { id: 'panel-1' } })
    expect(tables.panel_participants).toHaveLength(1)
  })
})
