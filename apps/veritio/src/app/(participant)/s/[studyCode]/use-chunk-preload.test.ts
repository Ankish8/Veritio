import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { collectQuestionTypes, loadPlayer } from './use-chunk-preload'

describe('collectQuestionTypes', () => {
  it('returns nothing for a null study', () => {
    expect(collectQuestionTypes(null)).toEqual([])
  })

  it('collects distinct types across every question section', () => {
    const types = collectQuestionTypes({
      screening_questions: [{ question_type: 'yes_no' }],
      pre_study_questions: [{ question_type: 'ranking' }],
      post_study_questions: [{ question_type: 'audio_response' }],
      survey_questions: [{ question_type: 'ranking' }, { question_type: 'nps' }],
    })

    expect([...types].sort()).toEqual(['audio_response', 'nps', 'ranking', 'yes_no'])
  })

  it('tolerates missing sections and malformed questions', () => {
    const types = collectQuestionTypes({
      survey_questions: [
        { question_type: 'nps' },
        {} as { question_type?: string },
        null as unknown as { question_type?: string },
      ],
    })

    expect(types).toEqual(['nps'])
  })
})

describe('loadPlayer', () => {
  const load = vi.fn<() => Promise<string>>()

  beforeEach(() => {
    vi.useFakeTimers()
    load.mockReset().mockRejectedValue(new Error('Failed to load chunk'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('waits for the connection, however long it takes', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const player = loadPlayer(load)
    await vi.advanceTimersByTimeAsync(600_000)
    load.mockResolvedValue('player')
    await vi.advanceTimersByTimeAsync(4_000)
    await expect(player).resolves.toBe('player')
  })

  it('gives up within ten seconds when the file stays away although they are online', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const failed = expect(loadPlayer(load)).rejects.toThrow('Failed to load chunk')
    await vi.advanceTimersByTimeAsync(10_000)
    await failed
    expect(load).toHaveBeenCalledTimes(4)
  })

  it('counts only the tries with a connection', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const player = loadPlayer(load)
    await vi.advanceTimersByTimeAsync(600_000)
    onLine.mockReturnValue(true)
    await vi.advanceTimersByTimeAsync(4_000)
    load.mockResolvedValue('player')
    await vi.advanceTimersByTimeAsync(4_000)
    await expect(player).resolves.toBe('player')
  })
})
