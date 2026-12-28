/**
 * Be interviewed in the terminal.
 *
 *   bun run try          in English
 *   bun run try --hi     in Hindi
 *
 * Type an answer, or /repeat, /skip, /silence, /resume or /end. Needs
 * INTERVIEW_AI_BASE_URL, INTERVIEW_AI_API_KEY and INTERVIEW_AI_MODEL. Without
 * them you see how the interviewer copes when the model is down.
 */

import { createInterface } from 'node:readline/promises'
import { advance, createModelCall, modelSettingsFromEnv, startInterview, type InterviewEvent, type Turn } from '../src'
import { GUIDES } from './guides'

const COMMANDS = ['repeat', 'skip', 'silence', 'resume', 'end'] as const
const dim = (text: string) => `\u001b[2m${text}\u001b[0m`

const guide = GUIDES[process.argv.includes('--hi') ? 'hi' : 'en']
const settings = modelSettingsFromEnv(process.env)
const complete = settings
  ? createModelCall(settings)
  : async () => {
      throw new Error('No model is set up')
    }
console.log(dim(settings ? `Model: ${settings.model}` : 'No model is set up, so only fixed lines are used.'))

let { state, turns } = startInterview(guide, 'text', Date.now())
const show = (spoken: readonly Turn[]) =>
  spoken.filter(({ role }) => role === 'interviewer').forEach(({ text }) => console.log(`\n${text}`))
show(turns)

const terminal = createInterface({ input: process.stdin, output: process.stdout })
process.stdout.write('\n> ')
for await (const line of terminal) {
  const command = COMMANDS.find((name) => line.trim() === `/${name}`)
  const event: InterviewEvent = command ? { type: command } : { type: 'answer', text: line }
  const step = await advance({ guide, state, turns, event, now: Date.now(), complete })
  state = step.state
  turns = [...turns, ...step.turns]
  if (step.trace) {
    const { status, note, rejected } = step.trace
    console.log(dim(`[${status}${note && `: ${note}`}${rejected ? `, line refused: ${rejected}` : ''}]`))
  }
  show(step.turns)
  if (state.status === 'ended') break
  process.stdout.write('\n> ')
}
terminal.close()
