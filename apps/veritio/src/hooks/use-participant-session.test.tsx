import { act } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/browser-detection', () => ({ warmupGeoLookup: () => {}, getBrowserDataWithGeo: async () => ({}) }))

import { renderHook } from '@/test/render-hook'
import { useStudyFlowPlayerStore } from '@/stores/study-flow-player'
import { useParticipantSession } from './use-participant-session'

const answers = (count: number) => Array.from({ length: count }, (_, i) => ({ questionId: `q${i}`, value: 'yes' }))
const keep = (progress: object, participantId = 'p1') => localStorage.setItem(`survey_progress_code_${participantId}`, JSON.stringify({
  participantId, sessionToken: `token-${participantId}`, currentStep: 'survey', currentQuestionIndex: 2, responses: answers(2), studyType: 'survey', ...progress,
}))

describe('coming back to a study', () => {
  let unmount = () => {}
  let replies: Record<string, object> = {}
  const calls: string[] = []

  const open = async (resumeToken: string | null = null) => {
    const hook = renderHook(
      () => useParticipantSession({ studyCode: 'code', resumeToken, isPreviewMode: false, studyLoaded: true, urlTags: null }),
      (children) => <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
    )
    unmount = hook.unmount
    // Someone whose study has no welcome page is at the first question right away
    await act(async () => { await hook.result.current.startSession() })
    await act(async () => { await new Promise((resolve) => setTimeout(resolve)) })
    return hook.result
  }

  beforeEach(() => {
    localStorage.clear()
    useStudyFlowPlayerStore.getState().reset()
    calls.length = 0
    replies = { 'validate-session': { valid: true }, code: { data: { participantId: 'new', sessionToken: 'new-token' } } }
    vi.stubGlobal('fetch', async (url: string) => {
      const name = url.split('/').find((part) => part in replies && part !== 'code') ?? 'code'
      calls.push(name)
      return Response.json(replies[name])
    })
  })
  afterEach(() => {
    unmount()
    vi.unstubAllGlobals()
  })

  it('goes on where people left, as the same participant', async () => {
    keep({})
    const session = await open()

    expect(session.current).toMatchObject({ participantId: 'p1', sessionToken: 'token-p1', restoredProgress: { currentStep: 'survey', currentQuestionIndex: 2 } })
    expect(calls).toEqual(['validate-session'])
  })

  it.each(['early_end', 'rejected', 'closed'])('starts fresh after "%s", because someone else may be next', async (currentStep) => {
    keep({ currentStep })
    const session = await open()

    expect(session.current.restoredProgress).toBeNull()
    expect(localStorage.getItem('survey_progress_code_p1')).toBeNull()
    await act(() => session.current.startSession())
    expect(session.current.participantId).toBe('new')
  })

  it('goes back to the instructions of a live website test, with the same version of the website', async () => {
    replies['validate-session'] = { valid: true, assignedVariantId: 'version-b' }
    keep({ currentStep: 'activity', studyType: 'live_website_test' })
    const session = await open()

    expect(session.current).toMatchObject({ assignedVariantId: 'version-b', restoredProgress: { currentStep: 'instructions' } })
  })

  it('uses what this device has when it is further than the link', async () => {
    replies['resume'] = { data: { participantId: 'p1', sessionToken: 'token-p1', currentStep: 'survey', currentQuestionIndex: 3, savedResponses: answers(3) } }
    keep({ currentQuestionIndex: 5, responses: answers(5) })
    expect((await open('token-p1')).current.restoredProgress?.currentQuestionIndex).toBe(5)
    unmount()

    keep({ currentQuestionIndex: 1, responses: answers(1) })
    expect((await open('token-p1')).current.restoredProgress?.currentQuestionIndex).toBe(3)
    unmount()

    localStorage.clear()
    keep({ currentQuestionIndex: 9, responses: answers(9) }, 'someone-else')
    expect((await open('token-p1')).current.restoredProgress?.currentQuestionIndex).toBe(3)
  })
})
