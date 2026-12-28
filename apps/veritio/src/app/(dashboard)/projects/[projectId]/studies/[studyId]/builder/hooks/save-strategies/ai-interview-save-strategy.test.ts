import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyGuide } from '@veritio/interview-engine'
import { selectAiInterviewIsDirty, useAiInterviewBuilderStore } from '@/stores/study-builder'
import { selectFlowIsDirty, useStudyFlowBuilderStore } from '@/stores/study-flow-builder'
import { aiInterviewSaveStrategy } from './ai-interview-save-strategy'
import type { SaveContext } from './types'

const studyId = '341e0b72-0278-4aa0-9939-3de1b56318fd'
const goal = 'Find out how people pay their bills.'

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const guideStore = () => useAiInterviewBuilderStore.getState()

function save(authFetch: (url: string, init: { method: string; body: string }) => Promise<Response>) {
  const stores = { setAiInterviewSaveStatus: vi.fn(), setFlowSaveStatus: vi.fn() }
  const flowStore = useStudyFlowBuilderStore.getState()
  const result = aiInterviewSaveStrategy.save({
    studyId,
    study: { study_type: 'ai_interview' },
    flowStore,
    isFlowDirty: selectFlowIsDirty(flowStore),
    authFetch,
    stores,
  } as unknown as SaveContext)
  return { result, stores }
}

describe('saving an AI interview', () => {
  const sent: { url: string; method: string; body: Record<string, any> }[] = []
  const accept = async (url: string, { method, body }: { method: string; body: string }) => {
    sent.push({ url, method, body: JSON.parse(body) })
    return reply(200, { data: {} })
  }

  beforeEach(() => {
    sent.length = 0
    guideStore().reset()
    guideStore().loadFromApi({ guide: emptyGuide(), studyId })
    const flow = useStudyFlowBuilderStore.getState()
    flow.reset()
    flow.loadFromApi({
      flowSettings: flow.flowSettings,
      screeningQuestions: [],
      preStudyQuestions: [],
      postStudyQuestions: [],
      surveyQuestions: [],
      studyId,
    })
  })

  it('sends nothing when nothing changed', async () => {
    expect(await save(accept).result).toEqual({ saved: false, savedTypes: [] })
    expect(sent).toEqual([])
  })

  it('sends the guide to its own endpoint and nowhere else', async () => {
    guideStore().updateGuide({ goal })

    expect(await save(accept).result).toEqual({ saved: true, savedTypes: ['content'] })
    expect(sent).toEqual([
      { url: `/api/studies/${studyId}/interview-guide`, method: 'PUT', body: { guide: { ...emptyGuide(), goal } } },
    ])
    expect(selectAiInterviewIsDirty(guideStore())).toBe(false)
  })

  it('keeps the guide out of the settings that participants receive', async () => {
    guideStore().updateGuide({ goal })
    useStudyFlowBuilderStore.getState().updateWelcomeSettings({ message: 'Hello' })

    expect(await save(accept).result).toEqual({ saved: true, savedTypes: ['content', 'flow'] })
    const settings = sent.find(({ url }) => url === `/api/studies/${studyId}`)?.body.settings
    expect(Object.keys(settings)).toEqual(['studyFlow'])
    expect(JSON.stringify(settings)).not.toContain(goal)
  })

  it('does not call text saved that was typed during the request', async () => {
    guideStore().updateGuide({ goal: 'Find out' })
    await save(async (url, init) => {
      guideStore().updateGuide({ goal })
      return accept(url, init)
    }).result

    expect(sent[0].body.guide.goal).toBe('Find out')
    expect(guideStore().guide.goal).toBe(goal)
    expect(selectAiInterviewIsDirty(guideStore())).toBe(true)
  })

  it('says why it failed and keeps the text', async () => {
    guideStore().updateGuide({ goal })
    const { result, stores } = save(async () => reply(403, { error: 'Permission denied' }))

    await expect(result).rejects.toThrow('Permission denied')
    expect(stores.setAiInterviewSaveStatus).toHaveBeenLastCalledWith('error')
    expect(guideStore().guide.goal).toBe(goal)
    expect(selectAiInterviewIsDirty(guideStore())).toBe(true)
  })
})
