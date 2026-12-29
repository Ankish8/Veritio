/**
 * Checks what the model wrote before anyone hears it. Small slips are repaired
 * (praise dropped, a second question cut). Anything else is refused, and the
 * interviewer uses a fixed line instead.
 */

import type { Language } from './guide'
import { isHindi, isWrongLanguage } from './language'
import { isLeading, judges } from './leading'
import { asksForASecret, explainsTheStudy, hasLink, quotesTheGoal, talksAboutTheStudy } from './secrets'
import { capitalize, claimsAFeeling, praises, withoutPraise } from './tone'
import { countWords, endsWithQuestion, similarity, splitSentences, unicode, wholeWords, wordsOf } from './words'

/** An aside replies to what they asked next to their answer. */
export type LineKind = 'follow_up' | 'clarification' | 'aside' | 'recap'

export type LineProblem =
  | 'empty'
  | 'no_question'
  | 'too_long'
  | 'wrong_language'
  | 'leading'
  | 'feelings'
  | 'private_data'
  | 'link'
  | 'reveals_goal'
  | 'repeats'

export type CheckedLine = { ok: true; text: string } | { ok: false; problem: LineProblem }

export interface LineContext {
  kind: LineKind
  language: Language
  goal: string
  /** What the researcher hopes to hear about. As private as the goal. */
  covers: readonly string[]
  /** The question they are on. The researcher's own words may come back in the line. */
  current: string
  /** What the participant said so far. Their words may come back too. */
  answers: readonly string[]
  /** Questions that may not be asked again. */
  questions: readonly string[]
}

const MAX_WORDS: Record<LineKind, number> = { follow_up: 30, clarification: 45, aside: 30, recap: 75 }
/** Far beyond any usable line, so it isn't worth the time to check. */
const MAX_CHARS = 800

/** "You said you use Word." Nothing else belongs in front of a follow-up. */
const THEIR_WORDS = unicode(
  '^(?:(?:so|and|earlier|okay),? )?you(?:[’\']ve)? (?:also |just )?(?:said|mentioned|told me|wrote|talked about)|^(?:\\S+ )?(?:आपने|aapne) (?:\\S+ ){0,6}(?:(?:कहा|बताया|बोला|लिखा|kaha|bataya|bola|likha)(?: था| tha)?,? (?:कि|ki)|(?:ज़िक्र|zikr))'
)
/** "Tell me what happened next." and "थोड़ा और बताइए।" ask just as well as a question. */
const REQUEST = unicode(
  '^(?:(?:please|and|so|then),? )?(?:tell|describe|walk|explain|show|give|think|talk|share|say) |(?:^|\\s)(?:बताइए|बताइये|बताएँ|बताएं|बताओ|समझाइए|समझाइये|bataiye|bataiyega|batayein|batao|samjhaiye)[।.]?$'
)
/** "मैं जानना चाहता हूँ कि ..." adds nothing, and gives the AI a gender. */
const ABOUT_ITSELF = unicode(
  '^(?:मैं|main) (?:\\S+ ){0,3}(?:(?:पूछ|pooch|puch+) (?:रह[ाी]|rah[ai])|(?:जानना|समझना|पूछना|jaa?nna|samajhna|pooch?na) (?:चाहत[ाी]|चाह रह[ाी]|chaht[ai]|chah rah[ai])) (?:हूँ|हूं|था|थी|hoon|hun|hu|tha|thi)(?: (?:कि|ki))?[,:]? '
)
const ASKING = 'what|how|why|when|where|who|which'
const ASKING_HI = 'क्या|क्यों|कैसे|कब|कहाँ|कहां|कौन|कौन-?स[ाीे]|कितन[ाीे]|किस|kya|kyun?|kyon|kaise|kab|kahan|kaun|kaun-?s[aei]|kitn[aei]|kis'
const ASKS_FOR_MORE = wholeWords(ASKING, ASKING_HI)
/** "did you", "was it": how a question starts without a question word. */
const HELPER =
  '(?:did|do|does|was|were|is|are|have|has|had|can|could|would|will) (?:you|it|they|he|she|that|this|there|your|the|any|anything|anyone)(?=[\\s?])'
/**
 * Where a second question starts: "What did you use, and what went wrong?" or
 * "Which app was it, do you still use it?" But not "how and where", not "When
 * you paid, did it work?", not "What did your brother, who does the bills, say?"
 * and not "और कौन", which means "who else".
 */
const SECOND_QUESTION = [
  unicode(
    `(?<!(?:^|\\s)(?:${ASKING})),? and (?:also )?(?:${ASKING}|whether|if|any|(?:did|do|does|was|were|is|are|have|has) (?:you|it|they|he|she|that|this|there|anything|anyone))(?=[\\s?]).*$`
  ),
  unicode(
    `(?<=^(?:(?:and|so),? )?(?:what|how|why|where|who|which) .*), (?:(?:and|or|but) )?(?:${HELPER}.*|(?:${ASKING}) (?:\\S+ ){0,3}${HELPER}[^,]*)$`
  ),
  unicode(`(?<=(?:^|\\s)(?:${ASKING_HI})\\s.*), (?:क्या|kya) .*$`),
  unicode(`(?:,|(?<=(?:^|\\s)(?:${ASKING_HI})(?=\\s).*\\s\\S+)) (?:और|aur) (?:(?:फिर|उसके बाद|phir|uske baad) )?(?:(?:आपने|आप|aapne|aap) )?(?:${ASKING_HI})(?=[\\s?]).*$`),
]

/** "How many bills, roughly, do you pay?" has no verb before the comma, so it isn't a question of its own yet. */
const HAS_VERB = wholeWords(
  'did|do|does|was|were|is|are|have|has|had|can|could|would|will|happen(?:s|ed)|go(?:es)?|went|makes?|made|comes?|came|tell|describe|explain|walk|show'
)

/** Asking the same thing again shares most of its words. */
const SAME_QUESTION = 0.75
/** "क्या समस्या हुई?" and "क्या समस्या थी?" ask the same. */
const TENSE = new Set('is are was were है हैं था थी थे हुआ हुई हुए hai hain tha thi hua hui hue'.split(' '))

export function checkLine(line: string, context: LineContext): CheckedLine {
  if (line.length > MAX_CHARS) return refuse('too_long')
  const { kind, current, answers, goal, covers, questions } = context
  const heard = [current, ...answers]
  const hidden = { goal, covers, known: [...answers, ...questions] }
  const sentences = splitSentences(tidy(line))
    .map((sentence) => withoutPraise(sentence).replace(ABOUT_ITSELF, ''))
    .filter(Boolean)
  if (sentences.length === 0) return refuse('empty')

  // One question at a time: whatever follows the first one goes. A recap and an aside have none.
  const asksAt = kind === 'recap' || kind === 'aside' ? -1 : findQuestion(sentences)
  if (kind === 'follow_up' && asksAt === -1) return refuse('no_question')
  const question = asksAt === -1 ? '' : withoutClaim(withoutSecondQuestion(sentences[asksAt]), heard)
  const statements = (asksAt === -1 ? sentences : sentences.slice(0, asksAt)).filter((sentence) => {
    if (endsWithQuestion(sentence) || REQUEST.test(sentence)) return false
    if (kind === 'follow_up') return THEIR_WORDS.test(sentence)
    if (claimsAFeeling(sentence) || explainsTheStudy(sentence, hidden)) return false
    // In a recap, "It's helpful to see the total" is what they said, not praise.
    return kind === 'recap' || !(praises(sentence) || talksAboutTheStudy(sentence))
  })

  let text = [...statements, question].filter(Boolean).join(' ')
  if (!text) return refuse('empty')
  if (countWords(text) > MAX_WORDS[kind] && question) text = question
  if (countWords(text) > MAX_WORDS[kind]) return refuse('too_long')

  if (isWrongLanguage(text, answers.at(-1) ?? '', context.language)) return refuse('wrong_language')
  if (hasLink(text, hidden.known)) return refuse('link')
  if (asksForASecret(text)) return refuse('private_data')
  const problem = claimsAFeeling(question)
    ? 'feelings'
    : question && isLeading(question, heard)
      ? 'leading'
      : kind === 'clarification' && talksAboutTheStudy(question)
        ? 'reveals_goal'
        : null
  // The answer to their question stands on its own, because ours comes back anyway.
  if (problem && kind === 'clarification' && statements.length > 0) return checkLine(statements.join(' '), context)
  if (problem) return refuse(problem)
  if (quotesTheGoal(text, hidden)) return refuse('reveals_goal')
  if (kind === 'follow_up' && isRepeat(question, questions)) return refuse('repeats')
  return { ok: true, text }
}

/** For the researcher's own questions. */
export function asksTwoThings(question: string): boolean {
  return splitSentences(question).filter(endsWithQuestion).length > 1 || withoutSecondQuestion(question) !== question
}

/** Also when the other one had "You said ..." in front. */
function isRepeat(question: string, others: readonly string[]): boolean {
  return others
    .flatMap((other) => [other, splitSentences(other).at(-1) ?? ''])
    .some((other) => similarity(other, question) >= SAME_QUESTION || differsInTenseOnly(other, question))
}

function differsInTenseOnly(a: string, b: string): boolean {
  const [first, second] = [a, b].map((text) => wordsOf(text).filter((word) => !TENSE.has(word)))
  return first.length > 1 && first.join(' ') === second.join(' ')
}

/** A real question if there is one, else a request. */
function findQuestion(sentences: readonly string[]): number {
  const at = sentences.findIndex(endsWithQuestion)
  return at === -1 ? sentences.findIndex((sentence) => REQUEST.test(sentence)) : at
}

function withoutSecondQuestion(question: string): string {
  const first = SECOND_QUESTION.reduce((text, pattern) => {
    const cut = text.replace(pattern, '')
    return HAS_VERB.test(cut) || isHindi(cut) ? cut : text
  }, question)
  if (first === question) return question
  return `${first}${endsWithQuestion(question) ? '?' : '.'}`
}

/** "You must have been worried, what did you do?" keeps only the question. */
function withoutClaim(question: string, heard: readonly string[]): string {
  const comma = question.search(/,\s/)
  if (comma === -1) return question
  const front = question.slice(0, comma)
  const rest = question.slice(comma + 1).trim()
  const claims = claimsAFeeling(front) || (judges(question, heard) && judges(front, heard))
  return claims && ASKS_FOR_MORE.test(rest) ? capitalize(rest) : question
}

/** Plain text on one line. Dashes read badly aloud, so they become commas. What stands around a semicolon is checked on its own. */
function tidy(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[*_`#]/g, '')
    .replace(/[\u2010\u2011]|(?<=\d)–(?=\d)/g, '-')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s*;\s+(\p{L})/gu, (_, letter: string) => `. ${letter.toUpperCase()}`)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["'“‘](.*)["'”’]$/, '$1')
    .trim()
}

function refuse(problem: LineProblem): CheckedLine {
  return { ok: false, problem }
}
