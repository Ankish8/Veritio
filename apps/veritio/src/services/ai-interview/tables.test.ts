import { describe, expect, it } from 'vitest'
import { loadAll, storable } from './tables'

/** A table in the order of its ids. `between` runs after every page, like other people who write at the same time. */
function table(count: number, between: (rows: Array<{ id: string }>) => void = () => {}) {
  const rows = Array.from({ length: count }, (_, index) => ({ id: `b${String(index).padStart(5, '0')}` }))
  const query = () => {
    let after = ''
    const self = {
      gt: (_: 'id', value: string) => ((after = value), self),
      order: () => self,
      limit: async (most: number) => {
        const data = rows.filter(({ id }) => id > after).slice(0, most)
        between(rows)
        return { data, error: null }
      },
    }
    return self
  }
  return { rows, query }
}

it('keeps everything but the characters that the database refuses', () => {
  const guide = { goal: 'Bills \u{1F44D}\uD83D', minutes: 20, questions: [{ ask: 'How\u0000?', show: null, required: true }] }
  expect(storable(guide)).toEqual({ goal: 'Bills \u{1F44D}', minutes: 20, questions: [{ ask: 'How?', show: null, required: true }] })
})

describe('loading every row', () => {
  it.each([0, 1, 999, 1000, 1001, 2500])('works with %i rows', async (count) => {
    const { rows, query } = table(count)
    expect(await loadAll(query)).toEqual(rows)
  })

  it('repeats nothing when rows are added meanwhile', async () => {
    const { query } = table(2500, (rows) => rows.unshift({ id: 'a' }, { id: 'a' }, { id: 'a' }))
    const loaded = await loadAll(query)
    expect(new Set(loaded.map(({ id }) => id)).size).toBe(2500)
    expect(loaded).toHaveLength(2500)
  })

  it('misses nothing when rows are deleted meanwhile', async () => {
    const { query } = table(2500, (rows) => rows.splice(0, 25))
    expect(await loadAll(query)).toHaveLength(2500)
  })

  it('fails instead of returning half', async () => {
    const failing = { gt: () => failing, order: () => failing, limit: async () => ({ data: null, error: { message: 'down' } }) }
    await expect(loadAll(() => failing)).rejects.toThrow('down')
  })
})
