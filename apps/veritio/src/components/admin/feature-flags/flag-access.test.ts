import { describe, expect, it } from 'vitest'
import { accessBody, NOBODY, opensToEveryone, readAccess, summarizeAccess, takeDraft, type FlagScope } from './flag-access'

const flag = (enabled: boolean, scope: FlagScope, scope_ids: string[] | null = null) => ({ enabled, scope, scope_ids })

describe('opening a flag to everyone', () => {
  it.each([
    ['switching it on', flag(false, 'global'), { enabled: true }, true],
    ['taking the list away while it is on', flag(true, 'user', ['mia@example.com']), { enabled: true, scope: 'global' as const }, true],
    ['a new flag that starts switched on', null, { enabled: true, scope: 'global' as const }, true],
    ['taking the list away while it is off', flag(false, 'user', ['mia@example.com']), { enabled: false, scope: 'global' as const }, false],
    ['switching it on for a list', flag(false, 'user', ['mia@example.com']), { enabled: true }, false],
    ['switching it off', flag(true, 'global'), { enabled: false }, false],
    ['saving what is already open', flag(true, 'global'), { enabled: true, scope: 'global' as const }, false],
  ])('asks again: %s', (_, before, after, expected) => {
    expect(opensToEveryone(before, after)).toBe(expected)
  })
})

describe('who can use a flag', () => {
  it.each([
    [flag(true, 'global'), 'Everyone', null],
    [flag(false, 'global'), 'Nobody', 'Everyone when switched on'],
    [flag(true, 'user', ['mia@example.com']), '1 person', 'mia@example.com'],
    [flag(true, 'user', ['mia@example.com', 'jo@example.com', 'ana@example.com', 'bo@example.com']), '4 people', 'mia@example.com, jo@example.com and 2 more'],
    [flag(true, 'user', []), 'Nobody', 'The list is empty'],
    [flag(false, 'user', ['mia@example.com', 'jo@example.com']), 'Nobody', '2 people when switched on'],
    [flag(true, 'organization', ['w1', 'w2']), '2 workspaces', 'Acme Research, w2'],
    [flag(false, 'organization'), 'Nobody', 'The list is empty'],
  ])('says it at a glance: %j', (from, who, detail) => {
    expect(summarizeAccess(from, { w1: 'Acme Research' })).toEqual({ who, detail })
  })
})

describe('editing the list', () => {
  const type = (draft: string, user: string[] = []) => {
    const next = takeDraft({ ...NOBODY, user, draft })
    return { user: next.user, draft: next.draft }
  }

  it('saves only the list that fits', () => {
    const access = readAccess(flag(true, 'user', ['mia@example.com']))
    expect(accessBody(access)).toEqual({ scope: 'user', scopeIds: ['mia@example.com'] })
    expect(accessBody({ ...access, scope: 'organization', organization: ['w1'] })).toEqual({ scope: 'organization', scopeIds: ['w1'] })
    expect(accessBody({ ...access, scope: 'global' })).toEqual({ scope: 'global', scopeIds: [] })
  })

  it('takes people however they were pasted', () => {
    const id = 'aB3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY'
    expect(type(` mia@example.com, <jo@example.com>;\n${id} `)).toEqual({ user: ['mia@example.com', 'jo@example.com', id], draft: '' })
    expect(type('  ')).toEqual({ user: [], draft: '' })
  })

  it('leaves a typo in the field', () => {
    expect(type('mia@example jo@example.com')).toEqual({ user: ['jo@example.com'], draft: 'mia@example' })
  })

  it('adds nobody twice', () => {
    expect(type('Mia@Example.com jo@example.com JO@example.com', ['mia@example.com']).user).toEqual(['mia@example.com', 'jo@example.com'])
  })
})
