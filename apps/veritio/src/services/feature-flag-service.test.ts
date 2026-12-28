import { beforeEach, describe, expect, it, vi } from 'vitest'

const rows = vi.hoisted(() => ({ flag: null as Record<string, unknown> | null, email: 'Ana@Example.com', memberships: ['11111111-1111-4111-8111-111111111111'], broken: [] as string[] }))

vi.mock('../lib/supabase/motia-client', () => ({
  getMotiaSupabaseClient: () => ({
    from: (table: string) => {
      let wanted: string[] = []
      const answer = (data: unknown) => (rows.broken.includes(table) ? { data: null, error: { message: 'connection lost' } } : { data, error: null })
      const query = {
        select: () => query,
        eq: () => query,
        not: () => query,
        in: (_: string, ids: string[]) => ((wanted = ids), query),
        limit: async () => answer(rows.memberships.filter((id) => wanted.includes(id)).map((organization_id) => ({ organization_id }))),
        maybeSingle: async () => answer(table === 'user' ? { email: rows.email } : rows.flag),
      }
      return query
    },
  }),
}))

import { forgetCachedFlags, isFeatureEnabledFor } from './feature-flag-service'

const flag = (extra: Record<string, unknown>) => {
  rows.flag = { key: 'ai_interview', enabled: true, scope: 'global', scope_ids: [], ...extra }
}
const allowed = () => isFeatureEnabledFor('ai_interview', 'user-1')

describe('who a feature flag is on for', () => {
  beforeEach(forgetCachedFlags)

  it('is off when it does not exist or is switched off', async () => {
    rows.flag = null
    expect(await allowed()).toBe(false)
    forgetCachedFlags()
    flag({ enabled: false, scope: 'user', scope_ids: ['user-1'] })
    expect(await allowed()).toBe(false)
  })

  it('is on for everyone without a list', async () => {
    flag({})
    expect(await allowed()).toBe(true)
  })

  it.each([
    [['user-1'], true],
    [[' ana@example.com '], true],
    [['bo@example.com', 'user-2'], false],
    [[], false],
    [null, false],
  ])('goes by user id or email: %j is %s', async (scope_ids, expected) => {
    flag({ scope: 'user', scope_ids })
    expect(await allowed()).toBe(expected)
  })

  it.each([
    [['11111111-1111-4111-8111-111111111111'], true],
    [['a typo', '11111111-1111-4111-8111-111111111111'], true],
    [['a typo'], false],
    [['22222222-2222-4222-8222-222222222222'], false],
    [[], false],
  ])('goes by organization: %j is %s', async (scope_ids, expected) => {
    flag({ scope: 'organization', scope_ids })
    expect(await allowed()).toBe(expected)
  })

  it('does not say no when the database does not answer', async () => {
    rows.broken = ['feature_flags']
    flag({})
    await expect(allowed()).rejects.toThrow('connection lost')

    for (const [table, scope] of [['user', 'user'], ['organization_members', 'organization']]) {
      forgetCachedFlags()
      flag({ scope, scope_ids: ['11111111-1111-4111-8111-111111111111'] })
      rows.broken = [table]
      await expect(allowed()).rejects.toThrow('connection lost')
    }
    rows.broken = []
    expect(await allowed()).toBe(true)
  })

  it('goes by what it knew last while the database is down', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    flag({})
    expect(await allowed()).toBe(true)
    vi.setSystemTime(Date.now() + 10 * 60_000)
    rows.broken = ['feature_flags']
    expect(await allowed()).toBe(true)

    rows.broken = []
    flag({ enabled: false })
    expect(await allowed()).toBe(false)
    vi.useRealTimers()
  })

  it('stays off for a kind of list it does not know', async () => {
    flag({ scope: 'country', scope_ids: ['user-1'] })
    expect(await allowed()).toBe(false)
  })
})
