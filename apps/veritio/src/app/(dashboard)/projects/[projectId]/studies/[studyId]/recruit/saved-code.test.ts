import { expect, it } from 'vitest'
import { savedCode } from './saved-code'

const study = { id: 'study-1', url_slug: 'shop-talk', share_code: 'abc123' }
const stored = (studyId: string, urlSlug: string | null) => ({ studyId, _snapshot: { meta: { urlSlug } } }) as Parameters<typeof savedCode>[0]

it('is the address that was saved last', () => {
  expect(savedCode(stored('study-1', 'shop-talk-two'), study)).toBe('shop-talk-two')
})

it('is the share code once the address is removed', () => {
  expect(savedCode(stored('study-1', null), study)).toBe('abc123')
})

it('is never the address of the study that was open before', () => {
  expect(savedCode(stored('study-2', 'another-study'), study)).toBe('shop-talk')
  expect(savedCode({ studyId: null, _snapshot: null }, study)).toBe('shop-talk')
})
