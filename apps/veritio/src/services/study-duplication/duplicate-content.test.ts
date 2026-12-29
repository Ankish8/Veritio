import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { duplicateStudyContent } from './duplicate-content'

/** Knows the rows of the original and collects what is inserted. New rows get their label as an id. */
function database(original: Record<string, object[]>) {
  const inserted: Record<string, any[]> = {}
  const from = (table: string) => {
    const reply = { data: original[table] ?? [], error: null }
    const read = { eq: () => read, order: async () => reply, single: async () => ({ data: original[table]?.[0], error: null }) }
    return {
      select: () => read,
      insert: (rows: any[]) => {
        inserted[table] = [...(inserted[table] ?? []), ...rows]
        return Object.assign(Promise.resolve({ error: null }), { select: async () => ({ data: rows.map((row) => ({ ...row, id: `new ${row.label}` })), error: null }) })
      },
    }
  }
  return { supabase: { from } as unknown as SupabaseClient, inserted }
}

describe('copying a tree test', () => {
  it('keeps the right answers and the questions after each task', async () => {
    const { supabase, inserted } = database({
      studies: [{ study_type: 'tree_test', branding: null }],
      tree_nodes: [{ id: '1', parent_id: null, label: 'home' }, { id: '2', parent_id: '1', label: 'bills' }, { id: '3', parent_id: '1', label: 'help' }],
      tasks: [
        { question: 'Pay a bill', correct_node_id: null, correct_node_ids: ['2', '3', 'deleted'], post_task_questions: [{ id: 'q' }], position: 0 },
        { question: 'Older task', correct_node_id: '2', correct_node_ids: null, position: 1 },
      ],
    })
    await duplicateStudyContent(supabase, { originalStudyId: 'old', newStudyId: 'new' })

    expect(inserted.tasks).toEqual([
      { study_id: 'new', question: 'Pay a bill', correct_node_id: null, correct_node_ids: ['new bills', 'new help'], post_task_questions: [{ id: 'q' }], position: 0 },
      { study_id: 'new', question: 'Older task', correct_node_id: 'new bills', correct_node_ids: [], post_task_questions: undefined, position: 1 },
    ])
  })
})
