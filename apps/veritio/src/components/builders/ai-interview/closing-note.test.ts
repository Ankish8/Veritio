import { expect, it } from 'vitest'
import { closingNote } from './closing-note'

it('says when an interview closes, with the limits from Settings', () => {
  expect(closingNote({ closeDate: '2027-01-10T12:00:00Z', maxParticipants: 12 })).toBe('It closes on January 10 or after 12 participants. You can change both in Settings.')
})

it('names the usual limits as long as nobody chose others', () => {
  expect(closingNote({})).toMatch(/^It closes on \w+ \d+ or after 100 participants\./)
})
