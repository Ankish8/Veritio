/** Is a sentence free of praise, and of claims about how the participant feels? */

import { unicode, wholeWords } from './words'

const ADJECTIVES = [
  'great|good|nice|awesome|amazing|excellent|wonderful|fantastic|perfect|brilliant|lovely|impressive|cool|super',
  'interesting|insightful|fascinating|helpful|useful|valuable|thoughtful|clear',
  'बढ़िया|बहुत अच्छ\\p{M}*|बहुत ख़?ूब|(?:बहुत|बिल्कुल) सही|शानदार|शाबाश|वाह|कमाल|दिलचस्प|मददगार|उपयोगी',
  'ba[dr]h?iya|bahut ac?ch?h?[aei]|bahut khoob|bilkul sahi|shandaa?r|wah|dilchasp|mast',
].join('|')
const NOUNS = 'question|point|answer|example|insight|feedback|observation|detail|context'
const NOUNS_HI = 'सवाल|जवाब|बात|जानकारी|sawaa?l|jawaa?b|baat|jaa?nkaa?ri'

const HESITATION = "(?:(?:oh|ah|wow|okay|ok|right|sure|alright|got it|i see|ओह|अच्छा)[,.!]? )?"
const REACTS_TO = "(?:(?:that|this|it|your answer)(?:[’']s| is| sounds| was)|sounds|what|you(?:[’']ve| have)? (?:made|given|gave|shared|raised)|(?:यह|ये|yeh|ye)(?: तो| to| toh)?|आपका|आपकी|aapk[ai]) "
const VERY = '(?:(?:a|an|really|very|so|such|quite|super|truly|absolutely|बहुत|काफ़ी|bahut|bohot|kaafi) )*'

/** Praise or thanks in front of a sentence, or filling all of it. */
const PRAISE_OPENER = unicode(
  `^${HESITATION}(?:${[
    `(?:${REACTS_TO})?${VERY}(?:${ADJECTIVES})(?: (?:${NOUNS}|${NOUNS_HI}|to (?:hear|know)|है|hai))*(?: that)?`,
    '(?:many thanks|thanks|thank you|शुक्रिया|धन्यवाद|shukriya|dhanya[vw]aa?d)(?: [^,.!?।]*)?',
    '[^,.!?।]*(?:धन्यवाद|शुक्रिया|dhanya[vw]aa?d|shukriya)',
    '(?:that |it )?makes (?:total |perfect |a lot of )?sense',
    'well (?:said|done)',
    '(?:i[’\']?m )?glad (?:to|that|you)[^,.!?]*',
    '(?:i (?:really )?)?(?:love|appreciate) (?:that|this|it|you|your)[^,.!?]*',
    '(?:यह )?(?:जानकर|सुनकर) (?:बहुत )?(?:अच्छा लगा|ख़?ुशी हुई)',
    '(?:आपने )?सही (?:कहा|किया)(?: आपने)?',
    '(?:aapne )?sahi (?:kaha|kiya)(?: aapne)?',
  ].join('|')})\\s*(?:[,.!:;।]+|$)\\s*`
)
/** Praise with something attached: "It's great that you tried it again." */
const PRAISE_STATEMENT = [unicode(`^${HESITATION}${REACTS_TO}${VERY}(?:${ADJECTIVES})`), wholeWords(`(?:${ADJECTIVES}) (?:${NOUNS})`)]

const CLAIMS_A_FEELING = [
  wholeWords(
    '(?<!(?:did|do) )you (?:seem|sound|appear)',
    'you look (?:happy|sad|upset|tired|worried|confused|frustrated|angry|unsure)',
    'i can (?:only )?imagine',
    // "I can hear you." is an answer. "I can hear you're upset." is a claim.
    "i can (?:tell|hear|sense|see)(?! you(?=[\\s.,!?]|$)(?! (?:are|were|feel|felt|seem)))",
    "it (?:sounds|seems|looks) like (?:it|that|this|you(?:[’']?re| are| were| feel| felt))",
    '(?:that|it|this) (?:sounds|seems|feels)(?! like)',
    '(?:that|it|this|you) must (?:have (?:been|felt)|feel)',
    '(?:to hear|about) that(?= *[.,!]|$)',
    'i (?:can )?understand (?:how|that|your|why)',
    'feel for you'
  ),
  unicode('^(?:that|it|this) must be '),
  wholeWords(
    'आप (?:(?!क्या|कितन|कब|कैस)\\S+ ){0,3}(?:लग रह[ाीे]|लगते|लगती) (?:हैं|हो)',
    '(?:रह[ाीे]|लग[ाीे]|हु[आईए]|आय[ाीे]|आई|गए) हों?ग[ाीे]',
    'सुनकर (?:बहुत )?(?:दुख|अफ़?सोस|बुरा)',
    '(?:परेशानी|तकलीफ़?) समझ',
    'समझ सकत[ाीे] (?:हूँ|हूं|हैं)',
    'aap (?:(?!kya|kitn|kab|kais)\\S+ ){0,3}(?:lag rah[aei]|lagt[ei]) (?:hain?|ho)',
    '(?:rah[aei]|lag[aei]|hu[aei]|aay[aei]|gaye) hon?g[aei]',
    'sunkar (?:bahut )?(?:dukh|afsos|bura)',
    'samajh sakt[aei] (?:hoon|hun|hu|hain?)'
  ),
]

/** Drops praise and thanks in front, also when there are several in a row. */
export function withoutPraise(sentence: string): string {
  let rest = sentence
  for (let before = ''; before !== rest; ) {
    before = rest
    rest = rest.replace(PRAISE_OPENER, '')
  }
  return capitalize(rest)
}

export function praises(sentence: string): boolean {
  return PRAISE_STATEMENT.some((pattern) => pattern.test(sentence))
}

export function claimsAFeeling(sentence: string): boolean {
  return CLAIMS_A_FEELING.some((pattern) => pattern.test(sentence))
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
