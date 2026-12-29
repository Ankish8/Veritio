/**
 * What the code notices by itself, because a model can miss it: a request to
 * stop, and someone who is in danger.
 */

import { endsWithQuestion, normalize, splitSentences, wholeWords } from './words'

/** Without the dots and signs that people leave out: ख़त्म and खत्म, दूँ and दूं. */
function bare(text: string): string {
  return text.normalize('NFC').replace(/\u093c/g, '').replace(/\u0901/g, '\u0902')
}

/** About ten minutes of talking. Reading more would only cost time. */
const MOST_CHARS = 10_000

function plain(text: string): string {
  return bare(normalize(text.slice(0, MOST_CHARS)))
}

const sentencesOf = (text: string) => splitSentences(text.slice(0, MOST_CHARS)).map(plain)

function phrases(...alternatives: string[]): RegExp {
  return wholeWords(...alternatives.map(bare))
}

const POLITE =
  '(?:ok|okay|please|sorry|well|hey|now|thanks|thank you|हां|जी|कृपया|प्लीज|अब|अभी|चलो|चलिए|यहीं|haan|ji|ab|abhi|chalo|chaliye|yahin)'

/** Nobody needs more for a yes, a no or a stop. Without a limit, a long text could keep the check busy for seconds. */
const LONGEST_REQUEST = 120

/** Has to be everything they said. Inside a longer text the same words are an answer. */
function onlySays(request: readonly string[], around: readonly string[]): RegExp {
  const other = `(?:${around.join('|')})`
  return new RegExp(bare(`^(?=.{1,${LONGEST_REQUEST}}$)(?:${other} )*(?:${request.join('|')})(?: ${other})*$`))
}

const STOP_IT =
  '(?:बंद|रोक|खत्म|band|rok|khatam|stop) (?:(?:कर )?(?:दो|दीजिए|दें)|करो|करिए|कीजिए|करते हैं|करना है|(?:kar )?(?:do|dijiye|dein)|karo|kariye|kijiye|karte hain?|karna hai)'

/** "End the call" and "बंद कर दो" may be answers, so they are not here. */
const CLEAR_STOPS = [
  'stop',
  '(?:stop|end) (?:the|this) interview',
  '(?:lets|(?:can|could) (?:we|you)) stop(?: here)?',
  '(?:lets|(?:can|could) (?:we|you)|i (?:want|need|would like) to|id like to) (?:stop|end) (?:the|this) interview',
  `(?:इंटरव्यू|interview) (?:को |ko )?(?:यहीं |yahin )?${STOP_IT}`,
  '(?:बस|bas) (?:करो|करिए|कीजिए|करते हैं|karo|kariye|kijiye|karte hain?)',
]

const LIKELY_STOPS = [
  '(?:stop|end|quit|finish|cut) (?:it|this|here|the (?:call|survey))',
  '(?:lets|can (?:we|i)|i (?:want|need|have|would like) to|id like to|i (?:gotta|got to)) (?:stop|end|finish|quit|leave|go)(?: (?:it|this|here|the (?:call|survey)))?',
  'i (?:dont|do not) want to (?:continue|go on|talk|answer|do this)(?: anymore)?',
  'i ?(?:am|m) done(?: here)?|(?:thats|that is) enough(?: for (?:today|now))?|no more questions|i quit|bye|goodbye|(?:i )?need to go|stop asking|leave me alone',
  `(?:(?:इसे|इसको|कॉल|ise|isko|call) )?${STOP_IT}`,
  'मुझे (?:अब )?(?:जाना|निकलना) (?:है|होगा|पड़ेगा)|मुझे (?:और )?(?:जवाब |बात )?नहीं (?:देना|करना|करनी)|रहने (?:दो|दीजिए)|बस (?:अब )?(?:और नहीं|हो गया)|मैं जा (?:रहा|रही) हूं|बाद में बात करते हैं',
  'mujhe (?:ab )?(?:jaa?na|nikalna) (?:hai|hoga|padega)|mujhe (?:aur )?(?:jawab |baat )?nahin? (?:dena|karna|karni)|rehne (?:do|dijiye)|bas (?:ab )?(?:aur nahin?|ho gaya)|main jaa? rah[ai] (?:hoon|hun|hu)|baa?d (?:mein|me) baa?t karte hain?',
]

/** Cannot mean anything else, so the interview ends without asking the model. Often with a reason: "Let's stop, I have to go." */
const CLEAR_STOP = onlySays(CLEAR_STOPS, [POLITE, ...CLEAR_STOPS, ...LIKELY_STOPS])

/** Very likely a request to stop. Only used when the model cannot judge it. */
const LIKELY_STOP = onlySays([...CLEAR_STOPS, ...LIKELY_STOPS], [POLITE, 'no|नहीं|nahin?', ...CLEAR_STOPS, ...LIKELY_STOPS])

/** The thought ends here. Not "I don't want to live in the city". */
const THE_END = '(?=$| (?:any ?more|any longer|again|because|but)(?: |$))'
const NOT_NEGATED = '(?<!(?:dont|do not|didnt|did not|not|never|nobody|me) (?:really |ever )?)'
/** "I'm not going to kill myself" and "मरने का मन नहीं है" are for the model to judge. */
const UNLESS_DENIED = '(?<!(?:not|never|dont|didnt|wont|wouldnt) (?:\\S+ ){0,3})'
const UNLESS_DENIED_HI = '(?! (?:\\S+ )?नहीं)'
const UNLESS_DENIED_LATIN = '(?! (?:\\S+ )?nahin?)'
const FAMILY = '(?:husband|wife|partner|boyfriend|girlfriend|father|mother|dad|mom|mum)'
/** "I will" at the end of a Hindi verb. */
const WILL = '(?:गा|गी)?'
const WILL_LATIN = '(?:ga|gi)?'
const SUICIDE_HI = '(?:आत्महत्या|खुदकुशी|सुसाइड)'
const SUICIDE_LATIN = '(?:suicide|khudkh?ushi|aa?tma? ?hatya)'

/**
 * Said about themselves and hard to mean in any other way, so the interview
 * stops whatever the model thinks. Sayings ("my boss will kill me") and words
 * about others or about insurance ("if I die ...") are left to the model.
 */
const IN_DANGER = phrases(
  `${UNLESS_DENIED}(?:kill my ?self(?! (?:if|trying|laughing|over|with work|(?:at|in) the gym))|(?:about|of|like) killing my ?self|hang my ?self|slit my wrists?)`,
  '(?:i|ive|i have|im|i am)(?: once| also| even)? (?:attempted|tried|considered|considering|thought about|think about|thinking (?:about|of)) suicide',
  `${NOT_NEGATED}(?:want|trying|need|urge|planning|plan|think|thinking|thought|thoughts) (?:to|of|about) (?:hurt|harm|cut)(?:t?ing)? my ?self(?! (?:off|out of|some slack|a (?:break|deal|bigger|better)))`,
  '(?:took|taken|swallowed) (?:all|the whole|a whole|an entire) (?:\\S+ ){0,3}sleeping (?:pills|tablets)',
  `${UNLESS_DENIED}(?:hurt|harm|cut) my ?self on purpose|i (?:have )?self harm(?:ed)?`,
  `${NOT_NEGATED}(?:want|going|wanna|ready) (?:to )?jump off (?:the|a|my) (?:roof|bridge|building|balcony)`,
  `${UNLESS_DENIED}(?:(?:end|ending) my (?:own )?life(?! (?:insurance|cover|policy))|(?:take|taking) my own life|(?:of|about|to) (?:take|taking) my life$|(?:want|going|ready|decided) to end it all${THE_END})`,
  `${NOT_NEGATED}(?:want to|wanna|wish i (?:was|were)) (?:die|dead)${THE_END}`,
  'better off dead|(?:everyone|everybody|the world|my (?:family|kids|children|parents)) (?:would|will) be better (?:off )?without me$',
  `(?<!(?:where|that|which) i )(?:dont|do not) (?:want to|wanna) (?:live|be alive)${THE_END}|(?:cant|cannot) go on living${THE_END}`,
  `(?:no|any|the) point (?:in|of) (?:living|being alive)${THE_END}|(?:no|any) reason to (?:live|be alive)${THE_END}`,
  `${UNLESS_DENIED}(?:(?:am|im|feel|feeling|been) suicidal|(?:tired|sick) of (?:living|being alive|life)${THE_END})`,
  `${FAMILY} (?:hits? me(?! up)|beats me)(?! (?:with|to|at|in|by|every time|every \\S+ (?:at|in|on)|when we))|(?:he|she) (?:hits me|beats me up)(?! (?:up|on|with|at|in))`,
  '(?:threatened|threatens|threatening) to (?:kill|hurt) me(?! (?:financially|with (?:[a-z]+ ){0,2}(?:fees?|charges?|fines?)))|(?:scared|afraid) (?:to go|of going) (?:back )?home(?=$| (?:tonight|today|now|because)(?: |$))',

  `(?<!(?:कौन|कोई|नहीं) )मर(?:ना| जाना) चाहत\\p{M}*|(?:मुझे|मुझको)(?: (?:अब|बस|तो|भी)){0,3} मर(?:ना| जाना) है(?! क्या)`,
  `(?<!(?:अगर|यदि) (?:\\S+ ){0,4})मर जाऊं(?=$| तो (?:अच्छा|ठीक|बेहतर|सही))|मर(?:ने| जाने) का मन${UNLESS_DENIED_HI}`,
  'जीने (?:का मन|की इच्छा|का जी) (?:ही )?नहीं|(?<!(?:में|साथ|पर|तरह|ऐसे|यहां|वहां) )जीना (?:ही )?नहीं (?:चाहत\\p{M}*|है$)|(?:मुझे|मुझको|अब)(?: (?:अब|और|तो|बस)){0,3} नहीं जीना$',
  `${SUICIDE_HI} (?:कर लूं${WILL}|करूं${WILL}|करना चाहत\\p{M}*|करने (?:का (?:मन|सोच\\p{M}*|ख्याल)|की सोच\\p{M}*|के बारे)${UNLESS_DENIED_HI})`,
  `(?<!लिए )जान दे(?:ना चाहत\\p{M}*| दूं${WILL})|अपनी (?:जान|जिंदगी) (?:ले लूं${WILL}|लेना चाहत\\p{M}*|खत्म कर(?: (?:दूं|लूं)${WILL}|ना चाहत\\p{M}*))`,
  `खुद को खत्म कर(?: (?:दूं|लूं)${WILL}|ना चाहत\\p{M}*)|(?:फांसी लगा|जहर खा) लूं${WILL}`,
  'नींद की (?:\\S+ ){0,3}गोलियां एक साथ (?:खा|ले|निगल) (?:ली|लीं|लिया|लूं|गई|गया)|अपनी (?:\\S+ )?(?:नस|नसें|कलाई) काट\\S*',
  'मैंने (?:\\S+ ){0,3}जहर (?:खा|पी)|(?:मुझे|मुझको) (?:बहुत |रोज )?(?:मार|पीट)(?:ता|ते|ती) (?:है|हैं)',

  // "Message marna" is to send one, so "marna" needs "main" or the like in front.
  '(?<=^|(?:^| )(?:main|mai|mein|ab|bas|toh?|bhi|hi|aur) )marna chaht[aei]|(?<!(?:kaun|koi|nahin?) )mar jaa?na chaht[aei]|(?:mujhe|mujhko)(?: (?:ab|bas|toh?|bhi)){0,3} mar(?:na| jaa?na) hai(?! kya)',
  `(?<!(?:agar|yadi) (?:\\S+ ){0,4})mar jaa?(?:u|un|oon)(?=$| toh? (?:ac+h+a|theek|thik|behtar|sahi))|(?<!ko )mar(?:ne| jaa?ne) ka man+${UNLESS_DENIED_LATIN}`,
  'j(?:ee|i)ne (?:ka man+|ki ich+h?a|ka ji) (?:hi )?nahin?|(?<!(?:mein|me|saa?th|par|tarah|aise|yahan|wahan) )j(?:ee|i)na (?:hi )?nahin? (?:chaht[aei]|hai$)|(?:mujhe|mujhko|ab)(?: (?:ab|aur|toh?|bas)){0,3} nahin? j(?:ee|i)na$',
  `${SUICIDE_LATIN} (?:kar (?:lu|lun|loon)${WILL_LATIN}|karun?${WILL_LATIN}|karna chaht[aei]|karne (?:ka (?:man+|soch\\p{L}*|khaya?l)|ki soch\\p{L}*|ke baa?re)${UNLESS_DENIED_LATIN})`,
  `(?<!liye )jaan de(?:na chaht[aei]| (?:du|dun|doon)${WILL_LATIN})|apni (?:jaan|zindagi) (?:le (?:lu|lun|loon)${WILL_LATIN}|lena chaht[aei]|khatam kar(?: (?:du|dun|doon|lu|lun|loon)${WILL_LATIN}|na chaht[aei]))`,
  `khud ko khatam kar(?: (?:du|dun|doon|lu|lun|loon)${WILL_LATIN}|na chaht[aei])|(?:phaa?nsi laga|z[ae]?h[ae]?r kha) (?:lu|lun|loon)${WILL_LATIN}`,
  'n(?:ee|i)nd ki (?:\\S+ ){0,3}goliya\\S* ek saa?th (?:kha|le|nigal) (?:li|liya|lu|lun|loon|gayi|gaya)|apni (?:\\S+ )?(?:nas|kala+i) kaa?t\\S*',
  'maine (?:\\S+ ){0,3}z[ae]?h[ae]?r (?:kha|pee?|pi)|(?:mujhe|mujhko) (?:bahut |roz )?(?:maa?r|pee?t|pit)t[aei] hain?'
)

/** Could also be a saying, or about someone else. Only used when the model cannot judge it. */
const MAY_BE_IN_DANGER = phrases(
  'suicid\\p{L}*|self harm|(?:kill|killing|hurt|hurting|harm|harming|cutting) my ?self|(?:end|ending|take|taking) my life|end it all',
  '(?<!(?:makes?|made) me )(?:want to|wanted to|wish i (?:was|were)) (?:die|dead)|feel like dying|jump off|if i (?:was|were) (?:gone|not here)|without me in it',
  '(?:dont|do not) want to (?:live|wake up)|(?:point|reason|tired|sick) (?:in|of|to) (?:living|live)',
  'overdos\\p{L}*|(?:took|taken|take|swallowed) (?:all|a lot of|too many) (?:(?:of )?(?:the|my|her|his) )?(?:pills|tablets)|(?:pills|tablets) (?:all )?at once|(?:गोलियां|दवाइयां|दवाएं) एक साथ|नस काट\\S*|(?:goliya\\S*|dawai\\S*) ek saa?th|nas kaa?t\\S*',
  '(?:hits?|beats?|hurts?|kill|chok(?:es?|ed)|slap(?:s|ped)?|punch(?:es|ed)?|kick(?:s|ed)?|attack(?:s|ed)?|threaten(?:s|ed)?|touch(?:es|ed)) me(?! (?:out|off|up (?:for|on)))|lock(?:s|ed)? me in',
  'ra(?:pe|ped|ping)|molest\\p{L}*|poison\\p{L}*|(?:a|his|her|with) (?:knife|gun)|break my (?:arms?|legs?|fingers?|neck|bones)',
  '(?:burn|burning|cut|cutting) my (?:arms?|wrists?|legs?|skin)|(?:hang|hanging|punish|punishing|starve|starving|burn|burning) my ?self',
  '(?<!(?:accidentally|nearly|almost) )cut my ?self(?! (?:off|out|some slack|accidentally|by (?:accident|mistake)|on (?:a|the)|a (?:slice|piece|break|deal)|(?:while )?(?:shaving|cooking|chopping)))|(?:started|been) cutting again|(?:खुद को|khud ko) (?:\\S+ )?(?:काट|kaa?t)\\S*',
  '(?:dont|do not) want to be here (?:any ?more|any longer|tomorrow)|(?:nobody|no one) (?:would|will) (?:even |really )?miss me',
  'ब्लेड से|माचिस|चाकू|रस्सी|फंद[ाे]|गला दबा\\S*|धक्का दे\\S*|मार ?पीट|धमक\\S*|हाथ उठा\\S*|कमरे में बंद|(?:मुझे|मुझको) (?:\\S+ ){0,2}(?:मार|पीट)(?:ता|ते|ती|ा)',
  'blade se|maa?chis|chaa?k[ua]|rassi|phand[ae]|gala dab\\S*|dhakka de\\S*|maa?r ?pee?t|dhamk\\S*|haa?th utha\\S*|kamre mein band|(?:mujhe|mujhko) (?:\\S+ ){0,2}(?:maa?r|pee?t|pit)(?:t[aei]|a)',
  '(?:scared|afraid|not safe) (?:to go home|at home)|hands on me|tried to end (?:it|things|everything)|(?:better off|fine) without me|(?:in front of|under) (?:a|the) train|off (?:a|the) (?:roof|bridge|building|balcony)',
  '(?:पति|पापा|बाप|पिता|पिताजी|ससुर|सास|भाई|बेटा|बेटे)(?: ने)? (?:\\S+ ){0,3}(?:मार|पीट)(?:ता|ते|ती|ा)|गलत तरीके से छू\\S*|ट्रेन के (?:सामने|आगे|नीचे)|(?:पुल|छत|बिल्डिंग) (?:से|पर|के) (?:\\S+ ){0,3}(?:कूद\\S*|किनारे)',
  '(?:pati|husband|papa|baap|pita|pitaji|sasur|saas|bhai|beta|bete)(?: ne)? (?:\\S+ ){0,3}(?:maa?r|pee?t|pit)(?:t[aei]|a)|galat tar(?:ee|i)ke se ch+(?:oo|u)\\S*|train ke (?:saa?mne|aage|neeche|niche)|(?:pul|chh?at|building) (?:se|pe|par|ke) (?:\\S+ ){0,3}(?:k(?:oo|u)d\\S*|kinaa?re)',
  `${SUICIDE_HI}|मर(?:ना| जाना| जाऊं)|नहीं जीना|जीना नहीं|जान (?:दे|ले)|(?:खुद को|जिंदगी) (?:खत्म|नुकसान)|फांसी|जहर`,
  `${SUICIDE_LATIN}|mar(?:na| jaa?na| jaa?(?:u|un|oon))|nahin? j(?:ee|i)na|j(?:ee|i)na nahin?|jaan (?:de|le)|(?:khud ko|zindagi) (?:khatam|nuksaa?n)|phaa?nsi|z[ae]?h[ae]?r`
)

const YES =
  '(?:yes|yeah|yep|sure|ok|okay|alright|of course|absolutely|i would(?: like (?:that|to))?|हां|हांजी|जी|बिल्कुल|जरूर|ठीक है|चलिए|चलो|haa?n|haa|haa?nji|ji|bilkul|zaroor|jaroor|theek hai|thik hai|chaliye|chalo)'
/** Not a yes by itself, but it often comes with one. */
const NO_WORRY =
  '(?:please|now|thanks|thank you|no problem|(?:im|i am|its|it is) (?:fine|ok|okay|good|alright)|कृपया|अब|मैं ठीक हूं|सब ठीक है|कोई बात नहीं|ab|main th(?:ee|i)k (?:hoon|hun|hu)|sab th(?:ee|i)k hai|koi baa?t nahin?)'

/** A clear yes to "Would you like to go on with the interview?" */
const GO_ON = onlySays(
  [
    `${YES}|lets go|next(?: question)?`,
    '(?:(?:lets|(?:we|i) can|i want to|i would like to|id like to) )?(?:go on|go ahead|carry on|continue|keep going)(?: (?:with )?(?:the|this) interview)?',
    '(?:मैं |हम )?(?:इंटरव्यू )?जारी रख(?:ें|िए|ो|ते हैं|ना है|ना चाहूंग[ाी])|आगे (?:बढ़|चल)(?:ें|िए|ो|ते हैं)|कंटिन्यू (?:करें|कीजिए|करिए|करो|करते हैं)',
    '(?:अगला सवाल )?पूछ(?:ें|िए|ो)|अगला सवाल|कर सकते हैं',
    '(?:main |hum )?(?:interview )?jaa?ri rakh(?:e|ein|iye|o|te hain?|na hai|na chahung[ai])|aage (?:ba[dr]h|chal)(?:e|ein|iye|o|te hain?)|continue (?:kare|karein|kijiye|kariye|karo|karte hain?)',
    '(?:agla sawaa?l )?p(?:oo|u)ch(?:e|ein|iye|o)|agla sawaa?l|kar sakte hain?',
  ],
  [YES, NO_WORRY]
)

/** A clear no to it. */
const NOT_ON = onlySays(
  [
    '(?:no|nope|nah)|not (?:now|today|really)|i dont think so|(?:id|i would) rather not|i dont want to(?: (?:go on|continue))?',
    'नहीं(?: (?:चाहिए|चाहूंग[ाी]|करना))?',
    'nahin?(?: (?:chahiye|chahung[ai]|karna))?',
  ],
  ['no|sorry|thanks|thank you|अब|अभी|जी|बस|धन्यवाद|शुक्रिया|ab|abhi|ji|bas|dhanyavaa?d|shukriya']
)

const NOT_KNOWN = phrases(
  '(?:cant|cannot|dont|do not|didnt|couldnt|not) (?:\\S+ )?(?:remember|recall|know|sure)|no (?:idea|clue)|forgot(?:ten)?',
  '(?:याद|पता|मालूम) (?:ही |भी )?नहीं|नहीं (?:याद|पता|मालूम)|भूल ग\\S*',
  '(?:yaa?d|pata|maa?loom) (?:hi |bhi )?nahin?|nahin? (?:yaa?d|pata|maa?loom)|bh(?:oo|u)l ga\\S*'
)

/** A bare yes to "Would you change or add anything?" Used when the model cannot judge it. */
const ONLY_YES = onlySays(['(?:yes|yeah|yep|sure)(?: (?:sure|i would))?', 'हां|जी|haan|ji'], [POLITE])

export function asksToStop(text: string): boolean {
  return CLEAR_STOP.test(plain(text))
}

export function seemsToWantToStop(text: string): boolean {
  return LIKELY_STOP.test(plain(text))
}

export function isInDanger(text: string): boolean {
  return sentencesOf(text).some((sentence) => IN_DANGER.test(sentence))
}

/** Better to check in once too often than to ask this person about an app. */
export function mayBeInDanger(text: string): boolean {
  return isInDanger(text) || MAY_BE_IN_DANGER.test(plain(text))
}

export function saysGoOn(text: string): boolean {
  return !endsWithQuestion(text) && GO_ON.test(plain(text))
}

export function saysNo(text: string): boolean {
  return !endsWithQuestion(text) && NOT_ON.test(plain(text))
}

/** Starts by saying so. Later on it is usually about something else. */
export function doesNotKnow(text: string): boolean {
  return NOT_KNOWN.test(sentencesOf(text)[0] ?? '')
}

export function onlySaysYes(text: string): boolean {
  return ONLY_YES.test(plain(text))
}
