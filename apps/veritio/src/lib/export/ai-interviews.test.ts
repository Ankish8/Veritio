import { describe, expect, it } from 'vitest'
import type { GuideDraft, Turn } from '@veritio/interview-engine'
import type { InterviewQuestionResult, InterviewResult } from '@/services/results/ai-interview'
import { ANSWER_HEADERS, answerRows, TRANSCRIPT_HEADERS, transcriptRows } from './ai-interviews'
import { formatCSV } from './csv'

const question = (id: string, ask: string, outcome: InterviewQuestionResult['outcome']): InterviewQuestionResult => ({ id, ask, covers: ['SECRET'], covered: [], required: true, followUps: 0, outcome })
const asks = (questionId: string | null, text: string, kind: Turn['kind'] = 'question', atMs = 0): Turn => ({ role: 'interviewer', kind, text, questionId, atMs })
const says = (questionId: string, text: string, atMs = 0): Turn => ({ role: 'participant', kind: 'answer', text, questionId, atMs })

const interview: InterviewResult = {
  id: 'i', participantId: 'p', status: 'ended', endReason: 'completed', language: 'en', minutes: 20, activeMs: 300_000,
  startedAt: '2026-12-28T10:00:00Z', lastActivityAt: '2026-12-28T10:05:00Z', endedAt: '2026-12-28T10:05:00Z', mayNeedHelp: false,
  questions: [question('q1', 'How do you pay your bills?', 'answered'), question('q2', 'Who helps you, and how?', 'declined'), question('q3', 'What would you change?', 'no_time')],
  turns: [
    asks(null, 'Hi, thanks for joining.', 'welcome'),
    asks('q1', 'How do you pay your bills?'),
    says('q1', '=HYPERLINK("https://example.test")', 20_000),
    asks('q1', 'Which app?', 'follow_up', 20_000),
    asks('q1', 'Which app?', 'follow_up', 30_000),
    says('q1', 'मेरे बैंक का, "नीला" वाला', 65_000),
    asks('q1', 'Okay.', 'bridge', 65_000),
    asks('q2', 'Who helps you, and how?', 'question', 65_000),
    asks('closing', 'Would you change or add anything?', 'last_word', 90_000),
    says('closing', 'No', 95_000),
  ],
}

/** The team took out the second question after this interview. */
const guide = { questions: [{ id: 'q1' }, { id: 'q3' }] } as Pick<GuideDraft, 'questions'>

describe('answers as rows', () => {
  it('has one row per question, also for those without an answer', () => {
    expect(answerRows(interview, guide)).toEqual([
      [1, 'How do you pay your bills?', 'Answered', '=HYPERLINK("https://example.test")\n\nमेरे बैंक का, "नीला" वाला', 'Which app?'],
      ['', 'Who helps you, and how?', 'Skipped', '', ''],
      [2, 'What would you change?', 'Not asked', '', ''],
      ['', 'Anything to change or add', 'Answered', 'No', ''],
    ])
  })

  it('cannot run a formula in a spreadsheet, and never contains what a good answer covers', () => {
    const csv = formatCSV([ANSWER_HEADERS, ...answerRows(interview, guide)])
    expect(csv).toContain(`1,How do you pay your bills?,Answered,"'=HYPERLINK(""https://example.test"")`)
    expect(csv).not.toContain('SECRET')
  })
})

describe('transcripts as rows', () => {
  it('has one row each time someone spoke, with the question it was about', () => {
    expect([TRANSCRIPT_HEADERS, ...transcriptRows(interview)].slice(0, 4)).toEqual([
      ['Time', 'Speaker', 'Question', 'Text'],
      ['0:00', 'AI interviewer', '', 'Hi, thanks for joining.'],
      ['0:00', 'AI interviewer', 'How do you pay your bills?', 'How do you pay your bills?'],
      ['0:20', 'Participant', 'How do you pay your bills?', '=HYPERLINK("https://example.test")'],
    ])
    expect(transcriptRows(interview)).toContainEqual(['1:05', 'AI interviewer', 'Who helps you, and how?', 'Okay. Who helps you, and how?'])
  })
})
