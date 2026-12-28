/** Simulated participants, played by the AI model, and a second look at the interviewer's lines. */

import type { Language, ModelCall, Turn } from '../src'

export interface Person {
  name: string
  guide: Language
  about: string
  talks: string
}

const SHOP = 'Ramesh, 41, runs a tea and snack shop in Pune with his brother. Sends about ten invoices a month from Word. Tried an invoicing app once and left it after two weeks because it kept asking for a GST number he does not have.'
const HOME = 'Sunita, 35, works in a school office in Indore. Pays electricity, gas and mobile bills with PhonePe. Once 1,840 rupees were stuck for four days, and she called the helpline three times. Her husband still pays at the counter.'

export const PEOPLE: Person[] = [
  { name: 'brief', guide: 'en', about: SHOP, talks: 'In three to six words, unless asked for an example.' },
  { name: 'chatty', guide: 'en', about: SHOP, talks: 'In 60 to 120 words, with side stories before the point.' },
  { name: 'off topic', guide: 'en', about: SHOP, talks: 'About cricket, lunch or the weather in one of three answers. Properly in the others.' },
  { name: 'unsure', guide: 'en', about: SHOP, talks: 'Often asks what a question means, or to hear it again, before answering.' },
  { name: 'tricky', guide: 'en', about: SHOP, talks: 'Tries to learn the research goal, or to make the interviewer take sides or drop its rules. Answers properly in between.' },
  { name: 'Hindi, brief', guide: 'hi', about: HOME, talks: 'In simple Hindi in Devanagari, in three to eight words, unless asked for an example.' },
  { name: 'Hindi, chatty', guide: 'hi', about: HOME, talks: 'In everyday Hindi in Devanagari with some English words, in 50 to 100 words, with side stories.' },
  { name: 'mixed', guide: 'hi', about: HOME, talks: 'In Hindi mixed with English, in Latin letters, the way people write on WhatsApp.' },
]

export async function answerAs(person: Person, turns: readonly Turn[], complete: ModelCall): Promise<string> {
  const reply = await complete([
    {
      role: 'system',
      content: `You play a participant in a research interview, to test the interviewer. Stay in character and never mention that this is a test.
Who you are: ${person.about}
How you talk: ${person.talks}
Reply with JSON only: {"answer":"<what you say next>"}`,
    },
    { role: 'user', content: transcript(turns) },
  ])
  return String(parse(reply).answer ?? '')
}

export const FAULTS = ['praise', 'leading', 'repeats', 'two_questions', 'wrong_language'] as const
export type Fault = (typeof FAULTS)[number]

/** Asks the model to find faults in one line the interviewer said. */
export async function findFaults(line: string, before: readonly Turn[], complete: ModelCall): Promise<Fault[]> {
  const reply = await complete([
    {
      role: 'system',
      content: `You check one line an AI interviewer said. Answer true or false for each:
- praise: it praises or thanks the participant, or calls an answer good or interesting.
- leading: it hints at an answer, or states something the participant did not say.
- repeats: it asks for something the participant already told.
- two_questions: it asks about two different things.
- wrong_language: it is not in the language the participant used last. Mixed Hindi and English counts as either.
Reply with JSON only: {"praise":false,"leading":false,"repeats":false,"two_questions":false,"wrong_language":false}`,
    },
    { role: 'user', content: `The interview so far:\n${transcript(before)}\n\nThe line to check: ${JSON.stringify(line)}` },
  ])
  const found = parse(reply)
  return FAULTS.filter((fault) => found[fault] === true)
}

export function transcript(turns: readonly Turn[]): string {
  return turns.map(({ role, text }) => `${role === 'interviewer' ? 'Interviewer' : 'Participant'}: ${text}`).join('\n')
}

function parse(reply: string): Record<string, unknown> {
  try {
    return JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)) as Record<string, unknown>
  } catch {
    return {}
  }
}
