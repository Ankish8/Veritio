import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const refuse = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError')
}

beforeEach(() => vi.resetModules())
afterEach(() => vi.restoreAllMocks())

it.each([
  ['switched off', () => vi.spyOn(window, 'localStorage', 'get').mockImplementation(refuse)],
  ['full', () => vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)],
])('a study goes on when storage is %s', async (_, breakStorage) => {
  breakStorage()
  const { useStudyFlowPlayerStore } = await import('.')
  await useStudyFlowPlayerStore.persist.rehydrate()
  useStudyFlowPlayerStore.getState().setActivityComplete(true)
  expect(useStudyFlowPlayerStore.getState().activityComplete).toBe(true)
})
