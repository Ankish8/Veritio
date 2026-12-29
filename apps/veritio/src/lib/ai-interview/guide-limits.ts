/** The limits of the guide schema in the interview engine, for input fields and counters. */
export const GUIDE_LIMITS = {
  goal: { min: 10, max: 1000 },
  minutes: { min: 10, max: 45, step: 5 },
  welcome: 600,
  helpMessage: 600,
  questions: 30,
  ask: 400,
  covers: 6,
  cover: 160,
  showUrl: 2000,
  showLabel: 120,
} as const
