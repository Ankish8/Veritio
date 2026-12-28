import { describe, expect, it } from 'vitest'
import { progressOnly } from './chat-utils'

describe('what an AI interview sends over the realtime stream', () => {
  it('says which tool is running, without what it found', () => {
    expect(progressOnly({ type: 'tool_start', toolName: 'get_ai_interview_results', description: 'Fetching interview results...' })).toEqual({
      type: 'tool_start',
      toolName: 'get_ai_interview_results',
      description: 'Fetching interview results...',
    })
    expect(progressOnly({ type: 'tool_done', toolName: 'get_ai_interview_results', result: { answers: ['I forgot'] } })).toEqual({
      type: 'tool_done',
      toolName: 'get_ai_interview_results',
    })
  })

  it('keeps every word of the answer back', () => {
    expect(progressOnly({ type: 'text_delta', content: 'They said' })).toBeNull()
    expect(progressOnly({ type: 'message_complete', messageId: 'm', conversationId: 'c', content: 'They said' })).toBeNull()
    expect(progressOnly({ type: 'study_data_changed', sections: ['flow'], data: {} })).toBeNull()
  })
})
