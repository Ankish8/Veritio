import type { InterviewGuide, Show } from './guide'

export type Channel = 'voice' | 'text'

/** What the participant did. */
export type InterviewEvent =
  | { type: 'answer'; text: string }
  | { type: 'repeat' }
  | { type: 'skip' }
  /** Voice only: they have said nothing for a while. */
  | { type: 'silence' }
  /** They came back after a dropped call or a closed tab. */
  | { type: 'resume' }
  | { type: 'end' }

export type TurnKind =
  | 'answer'
  | 'welcome'
  /** Short words between two questions: "Okay." */
  | 'bridge'
  /** A question from the guide, word for word. */
  | 'question'
  | 'follow_up'
  /** An answer to the participant's own question, or a way back to the topic. */
  | 'clarification'
  | 'ask_again'
  | 'nudge'
  | 'recap'
  | 'last_word'
  /** Where to find help, and whether they want to go on. */
  | 'check_in'
  | 'help'
  | 'goodbye'

export interface Turn {
  role: 'interviewer' | 'participant'
  kind: TurnKind
  text: string
  /** Null for the welcome and the goodbye. The closing question has an id of its own. */
  questionId: string | null
  /** Time spent in the interview so far, without breaks. */
  atMs: number
}

/** How a question ended. */
export type Outcome =
  | 'answered'
  /** Something was still missing, but the follow-ups or the time ran out. */
  | 'partly'
  | 'declined'
  | 'off_topic'
  | 'unclear'
  /** They answered, but the model could not or would not read it. */
  | 'unread'
  /** They may need help. The model never sees this answer again, so nothing brings it up later. */
  | 'sensitive'
  /** Optional question skipped because an earlier answer covered it. */
  | 'already_answered'
  | 'no_time'

export interface QuestionProgress {
  outcome: Outcome | null
  /** Positions in the question's `covers` that came up. */
  covered: number[]
  followUps: number
  /** Times we answered a question of theirs. */
  clarifications: number
  /** Times they asked for a moment, or to hear it again. */
  pauses: number
  /** Times we led them back to the topic or asked them to say it again. */
  retries: number
  /** They already spoke about this before it was asked. */
  touched: boolean
  askedAtMs: number | null
  doneAtMs: number | null
}

export type EndReason = 'completed' | 'time_up' | 'participant' | 'distress'

/** Everything needed to carry on, apart from the turns. Plain JSON, safe to store. */
export interface InterviewState {
  version: 1
  channel: Channel
  status: 'active' | 'paused' | 'ended'
  endReason: EndReason | null
  /** The question they are on. Null once the interview has ended. */
  currentId: string | null
  progress: Record<string, QuestionProgress>
  /** We told them where to find help and asked if they want to go on. */
  checkingIn: boolean
  /** Time spent in the interview so far, without breaks. */
  activeMs: number
  lastEventAt: number
  silences: number
  timeNoteGiven: boolean
  /** Goes up with every step. Lets a database refuse the same step twice. */
  revision: number
}

/** Why the interviewer did what it did. For tests and quality checks only. */
export interface Trace {
  status: string
  note: string
  /** What the model wanted to say. */
  suggested: string
  /** Why that was not said, if it wasn't. */
  rejected: string | null
}

export interface Step {
  state: InterviewState
  /** To add to the transcript: the participant's words first, then ours. */
  turns: Turn[]
  show: Show | null
  trace: Trace | null
}

export interface ModelMessage {
  role: 'system' | 'user'
  content: string
}

/** Runs the AI model and returns its raw text. May throw. */
export type ModelCall = (messages: ModelMessage[]) => Promise<string>

export interface AdvanceInput {
  guide: InterviewGuide
  state: InterviewState
  /** Everything said so far, oldest first. */
  turns: readonly Turn[]
  event: InterviewEvent
  /** The current time in milliseconds. */
  now: number
  complete: ModelCall
  /** Only asks whether someone may need help, so it can have a budget of its own. The same as `complete` when left out. */
  completeSafety?: ModelCall
}
