import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_ANSWER_CHARS, type InterviewTurn, type InterviewView, type StepResult } from '@/lib/ai-interview/types'
import { createInterviewStore } from './interview-store'
import type { Kept, KeptText } from './kept-text'
import { RequestProblem, type InterviewRequests } from './requests'

const line = (position: number, text: string, kind: InterviewTurn['kind'] = 'question'): InterviewTurn => ({
  position,
  role: 'interviewer',
  kind,
  text,
  questionId: 'bills',
})
const said = (position: number, text: string): InterviewTurn => ({ position, role: 'participant', kind: 'answer', text, questionId: 'bills' })

const START: InterviewView = {
  interviewId: 'one',
  revision: 1,
  status: 'active',
  endReason: null,
  language: 'en',
  minutes: 20,
  question: { id: 'bills', number: 1, text: 'How do you pay your bills?', show: null },
  totalQuestions: 3,
  progress: 0,
  checkingIn: false,
  turns: [line(0, 'Hi, thanks for joining.', 'welcome'), line(1, 'How do you pay your bills?')],
}

const reply = (turns: InterviewTurn[], changes: Partial<StepResult> = {}): StepResult => ({
  ...START,
  revision: 2,
  applied: true,
  turns,
  ...changes,
})

function setUp({ open = START, earlier = null as Kept | null } = {}) {
  const stored: Record<string, Kept | null> = { one: earlier }
  const kept: KeptText = {
    read: (id) => stored[id] ?? null,
    write: (id, next) => void (stored[id] = next.draft || next.sent ? next : null),
    clear: (id) => void (stored[id] = null),
  }
  const requests = {
    open: vi.fn<InterviewRequests['open']>().mockResolvedValue(open),
    step: vi.fn<InterviewRequests['step']>(),
  }
  const store = createInterviewStore(requests, kept)
  return { requests, now: () => store.getState(), stored: () => stored.one }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('opening an interview', () => {
  it('asks the server once, however often the page asks', async () => {
    const { now, requests } = setUp()
    await Promise.all([now().open(), now().open()])
    await now().open()

    expect(requests.open).toHaveBeenCalledTimes(1)
    expect(now().view?.turns).toHaveLength(2)
    expect(now().waiting).toBe(false)
  })

  it('gets over a short hiccup by itself', async () => {
    const { now, requests } = setUp()
    requests.open.mockRejectedValueOnce(new RequestProblem('unreachable'))
    const opening = now().open()
    await vi.advanceTimersByTimeAsync(1_000)
    await opening

    expect(now().problem).toBeNull()
    expect(now().view).not.toBeNull()
  })

  it('says what is wrong and can be tried again', async () => {
    const { now, requests } = setUp()
    requests.open.mockRejectedValue(new RequestProblem('unreachable'))
    const opening = now().open()
    await vi.runAllTimersAsync()
    await opening
    expect(requests.open).toHaveBeenCalledTimes(3)
    expect(now()).toMatchObject({ view: null, waiting: false, problem: 'unreachable' })

    requests.open.mockResolvedValue(START)
    await now().tryAgain()
    expect(now()).toMatchObject({ view: { interviewId: 'one' }, problem: null })
  })

  it('does not try again by itself when that cannot help', async () => {
    const { now, requests } = setUp()
    requests.open.mockRejectedValue(new RequestProblem('gone'))
    await now().open()

    expect(requests.open).toHaveBeenCalledTimes(1)
    expect(now().problem).toBe('gone')
  })

  it('knows which lines someone has not answered yet', async () => {
    const { now } = setUp({ open: { ...START, turns: [...START.turns, said(2, 'By phone'), line(3, 'Okay.', 'bridge'), line(4, 'And cash?')] } })
    await now().open()

    expect(now().newFrom).toBe(3)
  })
})

describe('answering', () => {
  it('takes the answer out of the box at once and adds the reply', async () => {
    const { now, requests, stored } = setUp()
    await now().open()
    now().type('  Always by phone \n')
    requests.step.mockResolvedValue(reply([said(2, 'Always by phone'), line(3, 'What happened last time?', 'follow_up')]))
    const answering = now().answer()

    expect(now()).toMatchObject({ draft: '', waiting: true, sent: { event: { type: 'answer', text: 'Always by phone' }, revision: 1, seen: 2 } })
    await answering
    expect(now()).toMatchObject({ sent: null, waiting: false, newFrom: 2, view: { revision: 2 } })
    expect(now().view?.turns.map(({ position }) => position)).toEqual([0, 1, 2, 3])
    expect(stored()).toBeNull()
  })

  it('sends one step at a time, so a double click changes nothing', async () => {
    const { now, requests } = setUp()
    await now().open()
    now().type('Always by phone')
    requests.step.mockResolvedValue(reply([said(2, 'Always by phone')]))
    await Promise.all([now().answer(), now().answer(), now().skip(), now().end()])

    expect(requests.step).toHaveBeenCalledTimes(1)
  })

  it('keeps an answer that is empty or too long in the box', async () => {
    const { now, requests } = setUp()
    await now().open()
    for (const text of ['   \n', 'a'.repeat(MAX_ANSWER_CHARS + 1)]) {
      now().type(text)
      await now().answer()
      expect(now().draft).toBe(text)
    }
    expect(requests.step).not.toHaveBeenCalled()
  })

  it('keeps what is typed while waiting', async () => {
    const { now, requests } = setUp()
    await now().open()
    now().type('Always by phone')
    requests.step.mockResolvedValue(reply([said(2, 'Always by phone'), line(3, 'And cash?')]))
    const answering = now().answer()
    now().type('One more thing')
    await answering

    expect(now().draft).toBe('One more thing')
  })
})

describe('when an answer does not get through', () => {
  async function stuck(problem: ConstructorParameters<typeof RequestProblem>[0] = 'unreachable') {
    const all = setUp()
    await all.now().open()
    all.now().type('Always by phone')
    all.requests.step.mockRejectedValue(new RequestProblem(problem))
    const answering = all.now().answer()
    await vi.runAllTimersAsync()
    await answering
    return all
  }

  it('keeps the answer and sends the very same step again', async () => {
    const { now, requests, stored } = await stuck()
    expect(now()).toMatchObject({ waiting: false, problem: 'unreachable', sent: { event: { text: 'Always by phone' } } })
    expect(stored()?.sent).toMatchObject({ event: { text: 'Always by phone' } })

    requests.step.mockResolvedValue(reply([said(2, 'Always by phone')]))
    await now().tryAgain()
    expect(requests.step.mock.lastCall).toEqual(requests.step.mock.calls[0])
    expect(now()).toMatchObject({ problem: null, sent: null })
  })

  it('waits for the connection instead of trying in vain', async () => {
    const { now, requests } = await stuck('offline')

    expect(requests.step).toHaveBeenCalledTimes(1)
    expect(now().problem).toBe('offline')
  })

  it('does not say it twice when only the reply got lost', async () => {
    const { now, requests } = await stuck('slow')
    requests.step.mockResolvedValue(reply([said(2, 'Always by phone'), line(3, 'And cash?')], { applied: false }))
    await now().tryAgain()

    expect(now()).toMatchObject({ draft: '', wasReturned: false, sent: null, view: { revision: 2 } })
  })

  it('can be taken back to change it', async () => {
    const { now } = await stuck()
    now().type('And in cash')
    now().takeBack()

    expect(now()).toMatchObject({ draft: 'Always by phone\n\nAnd in cash', sent: null, problem: null })
  })
})

describe('ending the interview', () => {
  const goodbye = [line(4, "Okay, we'll stop here.", 'goodbye')]
  const next = [said(2, 'In cash'), line(3, 'Why cash?', 'follow_up')]
  const over = { status: 'ended' as const, endReason: 'participant' as const, question: null, revision: 3 }

  it('works from a tab that is behind', async () => {
    const { now, requests } = setUp()
    await now().open()
    requests.step.mockResolvedValueOnce(reply(next, { applied: false })).mockResolvedValueOnce(reply([...next, ...goodbye], over))
    await now().end()

    expect(requests.step.mock.calls.map(([, step]) => step)).toEqual([
      { event: { type: 'end' }, revision: 1, seen: 2 },
      { event: { type: 'end' }, revision: 2, seen: 2 },
    ])
    expect(now().view).toMatchObject({ status: 'ended', revision: 3 })
    expect(now().view?.turns).toHaveLength(5)
  })

  it('does not ask forever when the server refuses without a reason', async () => {
    const { now, requests } = setUp()
    await now().open()
    requests.step.mockResolvedValue(reply([], { applied: false, revision: 1 }))
    await now().end()
    expect(requests.step).toHaveBeenCalledTimes(1)
  })
})

it('does not leave an answer in the box that was heard after all', async () => {
  const { now, requests } = setUp()
  await now().open()
  now().type('Always by phone')
  requests.step.mockRejectedValueOnce(new RequestProblem('slow'))
  await now().answer()
  now().takeBack()
  expect(now().draft).toBe('Always by phone')

  requests.step.mockResolvedValue(reply([said(2, 'Always by phone'), line(3, 'And cash?')], { applied: false }))
  await now().skip()
  expect(now()).toMatchObject({ draft: '', wasReturned: false, view: { revision: 2 } })
})

it('sends no half emoji, because no database can keep it', async () => {
  const { now, requests } = setUp()
  await now().open()
  requests.step.mockResolvedValue(reply([said(2, 'By phone \u{1F44D}')]))
  now().type('By phone \u{1F44D}\uD83D')
  await now().answer()
  expect(requests.step).toHaveBeenCalledWith('one', expect.objectContaining({ event: { type: 'answer', text: 'By phone \u{1F44D}' } }))
})

it('gives the text back when another tab was first', async () => {
  const { now, requests, stored } = setUp()
  await now().open()
  now().type('Always by phone')
  requests.step.mockResolvedValue(reply([said(2, 'In cash'), line(3, 'Why cash?', 'follow_up')], { applied: false }))
  await now().answer()

  expect(now()).toMatchObject({ draft: 'Always by phone', wasReturned: true, view: { revision: 2 } })
  expect(now().view?.turns.at(-1)?.text).toBe('Why cash?')
  expect(stored()).toEqual({ draft: 'Always by phone', sent: null })
})

describe('after a reload', () => {
  const sent = { event: { type: 'answer' as const, text: 'Always by phone' }, revision: 1, seen: 2 }

  it('brings back what was typed', async () => {
    const { now } = setUp({ earlier: { draft: 'Always by', sent: null } })
    await now().open()

    expect(now().draft).toBe('Always by')
  })

  it('sends an answer again that the server has not taken yet', async () => {
    const { now, requests } = setUp({ earlier: { draft: 'And', sent } })
    requests.step.mockResolvedValue(reply([said(2, 'Always by phone')]))
    await now().open()

    expect(requests.step).toHaveBeenCalledWith('one', sent)
    expect(now()).toMatchObject({ draft: 'And', sent: null, view: { revision: 2 } })
  })

  it('forgets an answer that arrived', async () => {
    const open = { ...START, revision: 2, turns: [...START.turns, said(2, 'Always by phone'), line(3, 'And cash?')] }
    const { now, requests, stored } = setUp({ open, earlier: { draft: '', sent } })
    await now().open()

    expect(requests.step).not.toHaveBeenCalled()
    expect(now()).toMatchObject({ draft: '', wasReturned: false })
    expect(stored()).toBeNull()
  })

  it('forgets everything once the interview is over', async () => {
    const open = { ...START, status: 'ended' as const, question: null, revision: 2, turns: [line(3, 'Thank you.', 'goodbye')] }
    const { now, requests, stored } = setUp({ open, earlier: { draft: 'And', sent } })
    await now().open()

    expect(requests.step).not.toHaveBeenCalled()
    expect(now()).toMatchObject({ wasReturned: false, sent: null })
    expect(stored()).toBeNull()
  })

  it('gives an answer back that never arrived', async () => {
    const open = { ...START, revision: 2, turns: [...START.turns, line(2, 'Welcome back.', 'bridge'), line(3, 'How do you pay your bills?')] }
    const { now, requests } = setUp({ open, earlier: { draft: '', sent } })
    await now().open()

    expect(requests.step).not.toHaveBeenCalled()
    expect(now()).toMatchObject({ draft: 'Always by phone', wasReturned: true, sent: null })
  })
})

it('keeps nothing in the browser once the interview is over', async () => {
  const { now, requests, stored } = setUp()
  await now().open()
  now().type('Bye')
  expect(stored()).toEqual({ draft: 'Bye', sent: null })
  requests.step.mockResolvedValue(reply([line(2, "Okay, we'll stop here.", 'goodbye')], { status: 'ended', endReason: 'participant', question: null }))
  await now().end()
  expect(stored()).toBeNull()

  await now().skip()
  expect(requests.step).toHaveBeenCalledTimes(1)
})

it('still has the picture of a question after the next one', async () => {
  const picture = { kind: 'image' as const, url: 'https://example.com/bill.png', label: 'A bill' }
  const { now, requests } = setUp({ open: { ...START, question: { id: 'bills', number: 1, text: 'What do you see?', show: picture } } })
  await now().open()
  requests.step.mockResolvedValue(reply([line(2, 'And cash?')], { question: { id: 'cash', number: 2, text: 'And cash?', show: null } }))
  await now().skip()

  expect(now().shows).toEqual({ bills: picture })
})

it('starts over with a new interview', async () => {
  const { now, requests } = setUp()
  await now().open()
  now().type('Always by phone')
  requests.open.mockResolvedValue({ ...START, interviewId: 'two' })
  await now().startOver()

  expect(now()).toMatchObject({ draft: '', view: { interviewId: 'two' } })
})
