import { describe, expect, it } from 'vitest'
import type { Participant } from '@veritio/study-types'
import { peopleById } from './people'

const participant = (id: string, rest: Partial<Participant> = {}) => ({ id, status: 'completed', metadata: {}, identifier_value: null, ...rest }) as Participant
const byName = { primaryField: 'fullName', secondaryField: 'email' } as const
const mira = participant('a', { metadata: { demographic_data: { firstName: 'Mira', lastName: 'Rao', email: 'mira@example.test' } } })
const left = participant('b', { status: 'abandoned', identifier_value: 'jon@example.test' })
const unknown = participant('c')

describe('who is who', () => {
  it('uses the names the team chose, then the email, then a number', () => {
    const people = peopleById([mira, left, unknown], byName)
    expect([...people.values()].map(({ name, detail }) => [name, detail])).toEqual([['Mira Rao', 'mira@example.test'], ['jon@example.test', null], ['P3', null]])
  })

  it('never shows an email in an anonymous study', () => {
    const people = peopleById([mira, left], null)
    expect([...people.values()].map(({ name, detail }) => [name, detail])).toEqual([['P1', null], ['P2', null]])
  })
})
