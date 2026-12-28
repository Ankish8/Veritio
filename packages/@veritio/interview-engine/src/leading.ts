/** Does a question push someone towards an answer? */

import { isHindi } from './language'
import { endsWithQuestion, unicode, wholeWords, wordsOf } from './words'

const PUSHY = [
  wholeWords("(?:don[’']?t|do) you (?:also )?agree", "you(?:[’']d| would) (?:also )?agree", 'surely', 'obviously', 'is it fair to say', 'सहमत', 'sehmat'),
  // "Wouldn't a reminder help?"
  unicode("^(?:(?:so|and|but),? )?(?:(?:would|do|does|did|is|are|was|were|could|should|have|has|had)n|can|won)[’']?t "),
  // "It was slow, wasn't it?" The comma matters: "Did the total look right?" is fair.
  unicode(",\\s*(?:right|correct|no|yeah|सही है|sahi hai|(?:is|was|are|were|do|did|does|would)n[’']?t (?:it|that|they|you))\\s*\\?$"),
  unicode('(?:^|\\s)(?:है न|ना|na)\\s*\\?$'),
  // Not "क्या हुआ जब ...", where "क्या" means "what".
  unicode('^(?:तो |to )?(?:क्या|kya) (?!(?:हु|हो|कर|कि|दे|hu|ho|kar|ki|de)).* (?:नहीं|nahin?) (?:था|थी|थे|है|हैं|लगा|लगता|लगी|tha|thi|hai|hain|laga|lagta|lagi)\\s*\\?$'),
  wholeWords('नहीं लगता (?:कि|है)', 'nahin? lagta ki', '(?:मदद|help) (?:होगी|मिलेगी|hogi|milegi)'),
  // They name a cause or a solution of their own.
  unicode('^(?:was|is) it .{1,40} that (?:made|makes|caused|stopped|kept|led|put) '),
  unicode('^(?:did|does|do) .{1,40} make you '),
  wholeWords('(?:is|was) (?:that|this|it) (?:why|(?:the|a) (?:\\S+ )?reason)', '(?:क्या|kya) (?:\\S+ )?(?:इसी (?:वजह|कारण|लिए)|इसी?लिए|isi (?:wajah|kaa?ran|liye)|isi?liye)'),
  unicode('(?:^|\\s)(?:would|will|could|might) (?:it |that |this |an? |the )?(?:\\S+ ){0,3}help(?: (?:if|you|with)|\\s*\\?)'),
]

const QUESTION_WORD = wholeWords("(?:what|how|why|when|where|who)(?:[’']s)?", 'whom', 'whose', 'which')
const AUXILIARY = '(?:did|do|does|was|were|is|are|can|could|would|will|should|have|has|had|may|might|shall)'
/** "Did you wait?" and "After that, was it gone?", but not "The app was bad?" */
const INVERTED = unicode(
  `(?:^|[,;:]\\s*|(?:^|\\s)(?:so|and|but|or|then) )${AUXILIARY} |\\s${AUXILIARY} (?:you|it|he|she|they|we|that|this|there|your|anyone|anything) `
)
/** Too short to suggest anything: "Anything else?", "And then?", "For example?" */
const OPEN = unicode('^(?:(?:and|so|or),? )?(?:any|then|next|such as|for example|like|your |tell |describe |walk )')
const GIVES_A_REASON = wholeWords('because', 'क्योंकि', 'kyunki', 'kyonki')

/** An opinion or feeling. Only the researcher and the participant may bring one up. */
const JUDGMENT = [
  wholeWords(
    '(easy|easier|hard(?! cop)|harder|difficult|(?<!what (?:is|makes|does) (?:an? )?)good|bad(?:ly)?|great|useful|helpful|confusing|annoying|frustrating|slow|fast|boring|terrible|awful)',
    '(painful|stressful|complicated|challenging|expensive|unfair|unreliable|better|worse)',
    '(worried|angry|upset|annoyed|frustrated|confused|disappointed|cheated|scared|anxious|stressed)',
    "you (?:\\S+ )?(love|like|enjoy|hate|dislike)(?! (?:to|that|this|it was))",
    '(frustrat|confus|annoy|upset|bother|worri|disappoint)(?:ed|es|s)? you',
    '(?:what|which)(?: kind of| sort of| other)? (problem|challenge|difficult(?:y|ie)|frustration)s?'
  ),
  wholeWords(
    'सबसे (?:\\S+ )?(परेशानी|दिक्कत|समस्या)|sabse (?:\\S+ )?(pareshaa?ni|dikkat|samasya)',
    '(मुश्किल|आसान|अच्छ[ाीे]|बुर[ाीे]|धीम[ाीे]|तेज़?|बेकार|ख़?राब|बेहतर|परेशान|महँग[ाीे]|महंग[ाीे]|पसंद|ग़?ुस्सा|दुख|डर|निराश)',
    '(mushkil|aasaa?n|acch?h?[aei]|achh?[aei]|bur[aei]|dheem[aei]|bekaa?r|kharaa?b|behtar|pareshaa?n|mehng[aei]|pasand|gussa|dukh|dar|nirash)'
  ),
]
/** "What would make it easier?" is about a wish, not about what happened. */
const ASKS_FOR_A_WISH = unicode('^(?:(?:and|so),? )?(?:what|how|which \\S+) (?:would|could) ')
const OFFERS_BOTH_SIDES = wholeWords('or', 'if any(?:thing)?', 'and dislike', 'या', 'ya')

/** `heard` is what the participant said and was asked: those judgments may come back. */
export function isLeading(question: string, heard: readonly string[]): boolean {
  if (PUSHY.some((pattern) => pattern.test(question))) return true
  if (!QUESTION_WORD.test(question)) {
    if (GIVES_A_REASON.test(question)) return true
    if (endsWithQuestion(question) && !isHindi(question) && !INVERTED.test(question) && !OPEN.test(question)) return true
  }
  return judges(question, heard)
}

/** Does it bring in an opinion or feeling that nobody has named yet? */
export function judges(text: string, heard: readonly string[]): boolean {
  if (OFFERS_BOTH_SIDES.test(text) || ASKS_FOR_A_WISH.test(text)) return false
  const words = heard.flatMap(wordsOf)
  return JUDGMENT.some((pattern) =>
    [...text.matchAll(new RegExp(pattern, 'giu'))].some(([match, ...groups]) => {
      const judgment = groups.find(Boolean) ?? match
      return !words.some((word) => word.startsWith(stemOf(judgment)))
    })
  )
}

/** "Confusing" also covers "confused", and "अच्छा" covers "अच्छी". */
function stemOf(word: string): string {
  const lower = word.normalize('NFC').toLowerCase()
  // "I asked for help" does not make it helpful.
  if (lower === 'useful' || lower === 'helpful') return lower
  return lower.replace(/(?:ing|ed|ful|ier|er|y|[ािीुूेैोौ]|(?<=\p{Script=Latin}{3})[aei])$/u, '')
}
