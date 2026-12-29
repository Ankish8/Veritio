import { expect, it, vi } from 'vitest'
import { InterviewError } from '../../services/ai-interview/errors'
import { classifyError } from './classify-error'

const logger = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() } as never

it('says why an interview could not be launched', () => {
  const reason = 'This study has reached its limit of 5 participants. Raise the limit in its Settings first.'
  expect(classifyError(new InterviewError('not_ready', reason), logger, 'Update study', { fallbackMessage: 'Failed to update study' })).toEqual({
    status: 409,
    body: { error: reason, code: 'not_ready' },
  })
})

it('keeps the text of other errors to itself', () => {
  expect(classifyError(new Error('relation "studies" is locked'), logger, 'Update study', { fallbackMessage: 'Failed to update study' })).toEqual({
    status: 500,
    body: { error: 'Failed to update study' },
  })
})
