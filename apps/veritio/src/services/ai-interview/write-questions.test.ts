import { beforeEach, describe, expect, it, vi } from 'vitest'

const model = vi.hoisted(() => ({ answer: '' as string | Error }))
vi.mock('./model', () => ({
  interviewModel: () => ({
    name: 'test-model',
    usage: { inputTokens: 0, outputTokens: 0 },
    complete: async () => {
      if (model.answer instanceof Error) throw model.answer
      return model.answer
    },
  }),
}))

import { writeQuestions } from './write-questions'

const brief = { goal: 'Learn how people pay their bills', language: 'en' as const, minutes: 20 }

describe('questions suggested by the AI', () => {
  beforeEach(() => void (model.answer = ''))

  it('come back ready for the guide', async () => {
    model.answer = JSON.stringify({ questions: [{ ask: 'How do you pay your bills?', covers: ['How often'], required: true, probing: 'light' }] })
    const [first] = await writeQuestions(brief)
    expect(first).toMatchObject({ ask: 'How do you pay your bills?', covers: ['How often'], required: true })
    expect(first.id).not.toBe('')
  })

  it.each([
    ['the AI is down', new Error('timeout')],
    ['the answer makes no sense', 'Sure! Here are some ideas.'],
    ['there is nothing useful in it', '{"questions":[]}'],
  ])('say so when %s', async (_, answer) => {
    model.answer = answer
    const warn = vi.fn()
    await expect(writeQuestions(brief, { warn } as never)).rejects.toMatchObject({ code: 'no_model' })
  })
})
