import { act } from 'react'
import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/browser-detection', () => ({ warmupGeoLookup: () => {}, getBrowserDataWithGeo: async () => ({}) }))

import type { ParticipantStudyData } from '@/hooks/use-participant-study'
import { useStudyFlowPlayerStore } from '@/stores/study-flow-player'
import { renderHook } from '@/test/render-hook'
import { useStudyPlayer } from './use-study-player'

describe('when no participant can be created', () => {
  let unmount = () => {}
  let status = 500
  /** Seconds between a reply and the next try */
  let pauses: number[] = []

  const open = async (study_type: string) => {
    const study = { id: 's1', study_type } as ParticipantStudyData
    const hook = renderHook(
      () => useStudyPlayer({ studyCode: 'code', initialStudy: study, initialPasswordRequired: null, initialError: null, isPreviewMode: false }),
      (children) => <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
    )
    unmount = hook.unmount
    act(() => useStudyFlowPlayerStore.setState({ currentStep: study_type === 'survey' ? 'survey' : 'activity' }))
    await wait(1)
    return hook.result
  }
  // Second by second, because React draws in between
  const wait = async (seconds: number) => {
    for (let i = 0; i < seconds; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    useStudyFlowPlayerStore.getState().reset()
    status = 500
    pauses = []
    let repliedAt = 0
    vi.stubGlobal('fetch', async () => {
      if (repliedAt) pauses.push((Date.now() - repliedAt) / 1_000)
      await new Promise((resolve) => setTimeout(resolve, 1_000))
      repliedAt = Date.now()
      return Response.json({ data: { participantId: 'p1', sessionToken: 'token' } }, { status })
    })
  })
  afterEach(() => {
    unmount()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('tries again by itself and waits longer each time, up to a minute', async () => {
    await open('survey')
    await wait(210)
    expect(pauses).toEqual([5, 10, 20, 40, 60, 60])
  })

  it('stops once the participant is there', async () => {
    const player = await open('survey')
    status = 201
    await wait(6)
    expect(player.current).toMatchObject({ participantId: 'p1', sessionToken: 'token', startError: null })

    await wait(300)
    expect(pauses).toEqual([5])
  })

  it.each([401, 403])('accepts a %i, because the password is wrong or the study is closed', async (refusal) => {
    status = refusal
    const player = await open('survey')
    await wait(300)
    expect(pauses).toEqual([])
    expect(player.current.startError).toBe(refusal)
  })

  it('leaves an interview to its own screen, which offers another try', async () => {
    const player = await open('ai_interview')
    await wait(300)
    expect(pauses).toEqual([])
    expect(player.current.startError).toBe(500)
  })
})
