import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@/test/render-hook'
import { useProgressRestoration } from './use-progress-restoration'

vi.mock('./use-participant-resume', () => ({ useParticipantResume: () => ({ resumeData: null, isLoading: false }) }))

const KEY = 'survey_progress_CODE_someone'

function save(studyType: string, currentStep: string): void {
  localStorage.setItem(
    KEY,
    JSON.stringify({ studyType, currentStep, participantId: 'p1', sessionToken: 'token', currentQuestionIndex: 0, responses: [{ questionId: 'q1', value: 'Pune' }] }),
  )
}

/** The server no longer takes the session of somebody who is complete. */
async function reopen() {
  const fetch = vi.fn(async () => Response.json({ valid: false }))
  vi.stubGlobal('fetch', fetch)
  const hook = renderHook(() => useProgressRestoration({ studyCode: 'CODE', resumeToken: null, isPreviewMode: false, studyLoaded: true }))
  await act(async () => {})
  const { restoredProgress } = hook.result.current
  hook.unmount()
  return { restoredProgress, asked: fetch.mock.calls.length > 0 }
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('useProgressRestoration', () => {
  it.each(['post_study', 'thank_you'])('keeps the answers at %s, although the participant is already complete', async (step) => {
    save('first_impression', step)
    const { restoredProgress, asked } = await reopen()
    expect(restoredProgress).toMatchObject({ currentStep: step, responses: [{ questionId: 'q1', value: 'Pune' }] })
    expect(asked).toBe(false)
    expect(localStorage.getItem(KEY)).not.toBeNull()
  })

  it('starts fresh when the session ended in the middle', async () => {
    save('first_impression', 'activity')
    expect(await reopen()).toEqual({ restoredProgress: null, asked: true })
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('starts fresh after a rejection', async () => {
    save('survey', 'rejected')
    expect(await reopen()).toEqual({ restoredProgress: null, asked: false })
  })
})
