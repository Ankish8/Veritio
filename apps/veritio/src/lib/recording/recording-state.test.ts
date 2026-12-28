import { describe, expect, it } from 'vitest'
import { UPLOAD_IDLE_LIMIT_MS, hasPlayableFile, uploadIdleCutoff } from './recording-state'

describe('uploadIdleCutoff', () => {
  it('leaves an hour for a slow part to fill', () => {
    const now = Date.parse('2026-12-28T12:00:00.000Z')

    expect(UPLOAD_IDLE_LIMIT_MS).toBe(60 * 60 * 1000)
    expect(uploadIdleCutoff(now)).toBe('2026-12-28T11:00:00.000Z')
  })
})

describe('hasPlayableFile', () => {
  const storedAt = '2026-12-28T12:00:00.000Z'

  it.each([
    ['ready', storedAt],
    ['completed', storedAt],
    ['transcribing', storedAt],
    // Rows from before completed_at was reliable still have to play.
    ['completed', null],
    ['ready', null],
  ])('plays a %s recording (stored at %s)', (status, completed_at) => {
    expect(hasPlayableFile({ status, completed_at })).toBe(true)
  })

  it('plays a recording whose transcript failed', () => {
    expect(hasPlayableFile({ status: 'failed', completed_at: storedAt })).toBe(true)
  })

  it('never plays a deleted recording, even though its file was stored', () => {
    expect(hasPlayableFile({ status: 'deleted', completed_at: storedAt })).toBe(false)
  })

  it.each(['uploading', 'failed', 'abandoned', 'transcribing', null])(
    'does not offer a %s recording that never reached storage',
    (status) => {
      expect(hasPlayableFile({ status, completed_at: null })).toBe(false)
      expect(hasPlayableFile({ status })).toBe(false)
    },
  )
})
