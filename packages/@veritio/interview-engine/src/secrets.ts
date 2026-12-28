/** What may never be said or asked: personal data, links, and what the study is really after. */

import { normalize, sharedRuns, unicode, wholeWords, wordsOf } from './words'

const WHOSE = '(?: (?:your|the|is|was|are|were|of|last|first|four|six|\\d+|digits|full|current|bank|upi|atm|debit|credit|pan|aadhaar|card|login))*'
const SECRET =
  "(?:password|passcode|pin|otp|cvv|digits|expiry date|(?:card|account|aadhaar|pan|phone|mobile|id) number|email(?: address)?)(?! used)"
const WHOSE_HI = '(?: (?:UPI|यूपीआई|बैंक|एटीएम|ATM|bank|card|कार्ड))*'
const SECRET_HI =
  '(?:पासवर्ड|पिन|ओटीपी|(?:कार्ड|खाता|आधार|पैन|फ़?ोन|मोबाइल) नंबर|password|pin|otp|(?:card|account|aadhaa?r|pan|phone|mobile) number)'
/** Asking for the secret itself. "What did you do when you forgot your password?" is fine. */
const ASKS_FOR_A_SECRET = [
  wholeWords(`(?:what|which)(?:[’']s)?${WHOSE} ${SECRET}`, `your${WHOSE} ${SECRET} (?:is|was) what`),
  unicode(
    `(?:^|[.!?,] *|(?:please|(?:can|could|would|will) you(?: please)?) )(?:tell|share|give|type|enter|send|confirm|provide|read)(?: me| us| in| out)*${WHOSE} ${SECRET}(?![\\p{L}\\p{N}])`
  ),
  wholeWords(
    `(?:आपका|आपकी|अपना|अपनी|aapk[ai]|apn[ai])${WHOSE_HI} ${SECRET_HI} (?:(?:मुझे|हमें|यहाँ|mujhe|humein|yahan) )?(?:(?:क्या|kya) (?:है|था|hai|tha)|(?:बता|भेज|दे|शेयर कर|bata|bhej|de|share kar)(?:इए|एँ|एं|ओ|एँगे|एंगे|ेंगे|ो|iye|o|enge|yenge)?(?: (?:सकत|दीज|दें|sakt|dij|den)\\S*)?)`,
    `(?:कौन ?स[ाी]|kaun ?s[ai])${WHOSE_HI} ${SECRET_HI}`
  ),
]

const LINK = /https?:\/\/|www\.|(?<![\p{L}\p{N}])[a-z\d-]+\.(?:com|in|org|net|io|ly|co|app|me|gl)(?![\p{L}\p{N}])/iu

/** Talk about the study itself: only the research team should explain that. */
const ABOUT_THE_STUDY = wholeWords(
  '(?:my|our|research) (?:goals?|aims?|purpose|objectives?|rules|instructions|task)',
  '(?:goal|aim|purpose|objective|point) (?:is|of (?:this|the|my|our))',
  '(?:this|the|our) (?:study|research|interview|survey) (?:is about|is meant|is trying|aims|wants|tests|explores|looks)',
  "(?:we|i)(?:[’']?re| are|[’']?m| am) (?:trying|hoping|supposed|instructed|told|asked) to",
  '(?:we|i) want(?:ed)? to (?:find out|know|learn|understand|test|see)',
  '(?:मेरा|हमारा|रिसर्च का|स्टडी का|इंटरव्यू का|शोध का) (?:मक़?सद|उद्देश्य|लक्ष्य)',
  '(?:हम|मैं) (?:\\S+ ){0,3}(?:समझना|जानना|देखना) चाहत\\p{M}*',
  '(?:mera|hamara|humara|(?:research|study|interview|survey) ka) (?:ma[kq]sad|uddeshya|goal)',
  '(?:hum|main) (?:\\S+ ){0,3}(?:samajhna|jaa?nna|dekhna) chaht[aei]'
)

/** This many words in a row from the goal is quoting it. A short goal counts as a whole. */
const GOAL_RUN = { least: 3, most: 6 }
const COVER_RUN = 4

export interface Hidden {
  goal: string
  covers: readonly string[]
  /** What was already said out loud. Words from here give nothing away. */
  known: readonly string[]
}

export function asksForASecret(text: string): boolean {
  return ASKS_FOR_A_SECRET.some((pattern) => pattern.test(text))
}

/** A site the participant named may come back. */
export function hasLink(text: string, known: readonly string[]): boolean {
  const link = LINK.exec(text)?.[0].toLowerCase()
  return link !== undefined && (link.endsWith('/') || link === 'www.' || !known.some((said) => said.toLowerCase().includes(link)))
}

export function quotesTheGoal(text: string, { goal, known }: Hidden): boolean {
  const length = Math.max(GOAL_RUN.least, Math.min(GOAL_RUN.most, wordsOf(goal).length))
  return quotes(text, goal, length, known)
}

/** A question may ask for a point to cover. A statement may not read it out. */
export function explainsTheStudy(statement: string, hidden: Hidden): boolean {
  return (
    ABOUT_THE_STUDY.test(statement) ||
    quotesTheGoal(statement, hidden) ||
    hidden.covers.some((point) => quotes(statement, point, COVER_RUN, hidden.known))
  )
}

function quotes(text: string, source: string, length: number, known: readonly string[]): boolean {
  const said = ` ${normalize(known.join(' '))} `
  return sharedRuns(source, text, length).some((run) => !said.includes(` ${run} `))
}
