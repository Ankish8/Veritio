/** What participants' browsers get to see of an interview. The goal and what a good answer covers stay on the server. */

import type { EndReason, InterviewEvent, Language, Show, Turn } from '@veritio/interview-engine'

/**
 * Stored with every interview, so we can tell what someone agreed to.
 * Change it whenever the text on the start screen says something new.
 */
export const INTERVIEW_CONSENT_VERSION = '2026-12-28'

/** Longer answers are refused. The browser stops people before that. */
export const MAX_ANSWER_CHARS = 5_000

/** `silence` is for voice only, and the server decides when someone comes back. */
export type ParticipantEvent = Extract<InterviewEvent, { type: 'answer' | 'repeat' | 'skip' | 'end' }>

export interface InterviewTurn extends Pick<Turn, 'role' | 'kind' | 'text' | 'questionId'> {
  position: number
}

export interface InterviewView {
  interviewId: string
  /** Send it back with the next step. */
  revision: number
  status: 'active' | 'paused' | 'ended'
  endReason: EndReason | null
  language: Language
  minutes: number
  /** The question they are on. Null at the closing question and after the end. */
  question: { id: string; number: number; text: string; show: Show | null } | null
  totalQuestions: number
  /** From 0 to 1. */
  progress: number
  /** They were told where to find help and are asked if they want to go on. */
  checkingIn: boolean
  /** Only the turns from the position the browser asked for. */
  turns: InterviewTurn[]
}

export interface StepResult extends InterviewView {
  /** False when this step was not taken, because another one came first. */
  applied: boolean
}

/** Part of the study that every participant's browser receives. */
export interface InterviewSummary {
  minutes: number
  language: Language
  /** False only in a preview, while the guide is unfinished. */
  ready: boolean
}
