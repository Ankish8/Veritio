import { expect, it } from 'vitest'
import { closingNote } from './closing-note'

it('says when an interview closes, with the limits from Settings', () => {
  expect(closingNote({ closeDate: '2027-01-10T12:00:00Z', maxParticipants: 12 })).toBe('It closes on January 10 or after 12 participants. You can change both in Settings.')
})

it('names the usual limits as long as nobody chose others', () => {
  expect(closingNote({})).toMatch(/^It closes on \w+ \d+ or after 100 participants\./)
})

it('names the same day as Settings, wherever the researcher is', () => {
  expect(closingNote({ closeDate: '2027-01-27T00:00:00.000Z' })).toContain('January 27')
  expect(closingNote({ closeDate: '2027-01-27T23:30:00.000Z' })).toContain('January 27')
})
