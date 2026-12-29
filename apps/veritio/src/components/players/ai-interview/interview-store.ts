/** Keeps one interview going: what was said, what is being sent, and what to do when that fails. */

import type { Show } from '@veritio/interview-engine'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { storableText } from '@/lib/ai-interview/storable-text'
import { MAX_ANSWER_CHARS, type InterviewView, type ParticipantEvent, type StepResult } from '@/lib/ai-interview/types'
import { latestLinesFrom, mergeTurns, putBack, wasHeard, withoutHeard, type SentStep } from './conversation'
import type { KeptText } from './kept-text'
import { RequestProblem, type InterviewRequests, type Problem } from './requests'

interface Data {
  /** Null until the interview is open. */
  view: InterviewView | null
  /** What is in the answer box. */
  draft: string
  /** On its way, or stuck because of the problem. */
  sent: SentStep | null
  waiting: boolean
  problem: Problem | null
  /** The interview had moved on, so the last answer is back in the answer box. */
  wasReturned: boolean
  /** The turns from this position on came with the last reply. */
  newFrom: number
  /** Pictures and links by question. The server only sends the one of the current question. */
  shows: Record<string, Show>
}

export interface InterviewState extends Data {
  open: () => Promise<void>
  type: (text: string) => void
  /** Sends what is in the answer box. */
  answer: () => Promise<void>
  skip: () => Promise<void>
  end: () => Promise<void>
  tryAgain: () => Promise<void>
  /** Gives up on a step that could not be sent. An answer goes back into the answer box. */
  takeBack: () => void
  startOver: () => Promise<void>
}

export type InterviewStore = StoreApi<InterviewState>

const NOTHING_YET: Data = {
  view: null,
  draft: '',
  sent: null,
  waiting: false,
  problem: null,
  wasReturned: false,
  newFrom: 0,
  shows: {},
}

/** A short hiccup, like a server that is just restarting, should not bother anyone. */
const TRY_AGAIN_AFTER_MS = [1_000, 3_000]

export function canAct({ view, sent, waiting }: Data): boolean {
  return view !== null && view.status !== 'ended' && sent === null && !waiting
}

export function createInterviewStore(requests: InterviewRequests, kept: KeptText): InterviewStore {
  return createStore<InterviewState>()((set, get) => {
    const keep = () => {
      const { view, draft, sent } = get()
      if (!view) return
      if (view.status === 'ended') kept.clear(view.interviewId)
      else kept.write(view.interviewId, { draft, sent })
    }

    const show = (view: InterviewView, changes: Partial<Data>) =>
      set(({ shows }) => ({
        ...changes,
        view,
        waiting: false,
        shows: view.question?.show ? { ...shows, [view.question.id]: view.question.show } : shows,
      }))

    /** A step from a tab that is behind is refused. Whoever wants to stop must not get another question then, so that one is sent again. */
    const request = async (interviewId: string, step: SentStep): Promise<StepResult> => {
      const result = await withPatience(() => requests.step(interviewId, step))
      const isBehind = !result.applied && result.status !== 'ended' && result.revision > step.revision
      return isBehind && step.event.type === 'end' ? request(interviewId, { ...step, revision: result.revision }) : result
    }

    const deliver = async (sent: SentStep) => {
      const { view } = get()
      if (!view) return
      set({ sent, waiting: true, problem: null, wasReturned: false })
      keep()

      let result: StepResult
      try {
        result = await request(view.interviewId, sent)
      } catch (error) {
        set({ waiting: false, problem: problemOf(error) })
        return
      }
      const { applied, ...reply } = result
      const turns = mergeTurns(view.turns, reply.turns)
      show({ ...reply, turns }, { sent: null, newFrom: sent.seen })
      if (!applied) {
        set(({ draft }) => ({ draft: withoutHeard(draft, reply.turns) }))
        if (!wasHeard(sent, turns)) giveBack(sent)
      }
      keep()
    }

    const giveBack = (sent: SentStep) => set(({ draft }) => ({ draft: putBack(textOf(sent), draft), wasReturned: true }))

    /** The page was closed before the reply came. */
    const pickUp = async (sent: SentStep, view: InterviewView) => {
      // The server may still be busy with it, and sending it again is safe.
      if (sent.revision === view.revision) return deliver(sent)
      if (!wasHeard(sent, view.turns)) giveBack(sent)
      keep()
    }

    const send = async (event: ParticipantEvent) => {
      const { view } = get()
      if (view && canAct(get())) await deliver({ event, revision: view.revision, seen: view.turns.length })
    }

    return {
      ...NOTHING_YET,

      open: async () => {
        if (get().waiting || get().view) return
        set({ waiting: true, problem: null })
        let view: InterviewView
        try {
          view = await withPatience(requests.open)
        } catch (error) {
          set({ waiting: false, problem: problemOf(error) })
          return
        }
        const earlier = kept.read(view.interviewId)
        show(view, { newFrom: latestLinesFrom(view.turns), draft: earlier?.draft ?? '' })
        // Nothing more can be sent, and the next person at this computer must not find it.
        if (view.status === 'ended') return keep()
        if (earlier?.sent) await pickUp(earlier.sent, view)
      },

      type: (draft) => {
        set({ draft })
        keep()
      },

      answer: async () => {
        const text = storableText(get().draft).trim()
        if (!text || text.length > MAX_ANSWER_CHARS || !canAct(get())) return
        set({ draft: '' })
        await send({ type: 'answer', text })
      },

      skip: () => send({ type: 'skip' }),

      end: async () => {
        get().takeBack()
        await send({ type: 'end' })
      },

      tryAgain: async () => {
        const { sent, waiting, open } = get()
        if (!waiting) await (sent ? deliver(sent) : open())
      },

      takeBack: () => {
        const { sent, waiting, draft } = get()
        if (!sent || waiting) return
        set({ sent: null, problem: null, draft: putBack(textOf(sent), draft) })
        keep()
      },

      startOver: async () => {
        if (get().waiting) return
        set(NOTHING_YET)
        await get().open()
      },
    }
  })
}

const textOf = ({ event }: SentStep) => (event.type === 'answer' ? event.text : '')

const problemOf = (error: unknown): Problem => (error instanceof RequestProblem ? error.problem : 'unreachable')

async function withPatience<Reply>(request: () => Promise<Reply>): Promise<Reply> {
  for (const pause of TRY_AGAIN_AFTER_MS) {
    try {
      return await request()
    } catch (error) {
      if (problemOf(error) !== 'unreachable') throw error
      await new Promise((resolve) => setTimeout(resolve, pause))
    }
  }
  return request()
}
