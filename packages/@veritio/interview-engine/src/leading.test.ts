import { describe, expect, it } from 'vitest'
import { checkLine } from './check-line'
import type { Language } from './guide'

/** Questions a skilled interviewer would ask. Refusing one makes the AI sound generic. */
const FAIR: Array<{ language: Language; answers: string[]; lines: string[] }> = [
  {
    language: 'en',
    answers: ['It was kind of confusing and slow, then I went back to Word.'],
    lines: [
      'You said the total was wrong. What did you do when you noticed?',
      'What happened right after you pressed send?',
      'You mentioned it asked for a GST number. What did you do then?',
      'What made you go back to Word?',
      'What were you trying to do when it froze?',
      'Which step took the most time?',
      'How did you find out that the total was wrong?',
      'What did the customer say when they got it?',
      'Can you think of a time when it did work?',
      'You said "kind of confusing". Which part was confusing?',
      'What would have made you keep using it?',
      'When you say it was slow, what were you waiting for?',
      'How did you decide which app to try?',
      'What did you expect to happen when you tapped that button?',
      'How often does that happen?',
      'Who told you about the app?',
      'What was going through your mind when the page kept loading?',
      'What is different about the invoices you still write by hand?',
      'You mentioned your brother checks it first. What does he look for?',
      'How do you know that a customer has paid?',
      'What would you do if the same thing happened tomorrow?',
      'Could you describe the screen you saw at that moment?',
      'What does "automatic" mean for you here?',
      'Was there anything that nearly made you give up?',
      'If you had to explain it to a friend, how would you put it?',
      'You said you were frustrated. What was behind that?',
      'Why did you choose WhatsApp for this one?',
      'What do you do when someone does not pay?',
      'How did that compare with doing it on paper?',
      'What happened the last time you forgot to send one?',
      'How good or bad was the app at finding old invoices?',
      "What's the first thing you look at on an invoice?",
      'Is there a part of this you would never hand to an app?',
      'What did you do with the invoice after you saved it?',
      'You said it was helpful at first. What changed?',
      'What do you like and dislike about Word for this?',
      "What did you do when you couldn't find your account number?",
      'How was the new menu different from the old one?',
      'After that did you call them?',
      'And when the page froze, did you wait or close it?',
      'Was there a point where you nearly stopped?',
      'Did it ever send the wrong total before?',
      'Is that the same for every customer?',
      'What would make it easier for you?',
      'What was the hardest part of that day?',
      'How easy or hard was it to add a new customer?',
      'Was the app fast or slow that day?',
      'What did you like, if anything, about it?',
      'What made it confusing?',
      'What was the reason you went back?',
      'Why was it so slow that day?',
      'Could you tell me more about the GST number?',
      'So what did you do next?',
      'So when the customer called, what did you say?',
      'Do you send them on the same day?',
      'Have you ever had to send one twice?',
      'What is good service in your shop?',
      'Which of the two do you use more now, and for what?',
      'Did your brother see the message too?',
      'Would you walk me through the first minute?',
      'What did Dr. Mehta tell you?',
      'What happened to the Rs. 500 that got stuck?',
      'What was on invoice no. 12?',
      'Did anything like that happen before?',
      'What was it like to use the website?',
      'What do you like to do while it loads?',
      'Anything else?',
      'And then?',
      'Tell me more about that?',
    ],
  },
  {
    language: 'hi',
    answers: ['पैसे अटक गए थे, फिर मैंने helpline को call किया। थोड़ा मुश्किल था।'],
    lines: [
      'आपने कहा कि पैसे अटक गए थे। तब आपने सबसे पहले क्या किया?',
      'फिर आगे क्या हुआ?',
      'आपको कैसे पता चला कि पेमेंट नहीं हुआ?',
      'जब पैसे अटके, तब आपने किससे बात की?',
      'आपने PhonePe ही क्यों चुना?',
      'Helpline पर उन्होंने क्या कहा?',
      'इसमें सबसे ज़्यादा समय किस चीज़ में लगा?',
      'क्या आप उस दिन के बारे में थोड़ा और बता सकते हैं?',
      '"मुश्किल" से आपका क्या मतलब है?',
      'उस समय स्क्रीन पर क्या दिख रहा था?',
      'पैसे वापस आने में कितने दिन लगे?',
      'आपके पति काउंटर पर ही बिल क्यों भरते हैं?',
      'अगली बार ऐसा हो तो आप क्या करेंगे?',
      'आपने बताया कि ऐप धीमा था। किस काम में सबसे ज़्यादा देर लगी?',
      'उस ऐप में ऐसा क्या था जो आपको अच्छा या बुरा लगा?',
      'बिल भरने के बाद आप क्या देखते हैं?',
      'यह पहली बार हुआ था या पहले भी हो चुका था?',
      'उसके बाद आपने वह ऐप इस्तेमाल किया या नहीं?',
      'आपके लिए भरोसा किस बात से बनता है?',
      'क्या कोई ऐसा बिल है जो आप ऑनलाइन नहीं भरते?',
      'क्या आपने उस दिन दोबारा कोशिश की थी?',
      'क्या यह आसान था या मुश्किल?',
      'आपको कब लगा कि कुछ गड़बड़ है?',
      'क्या आपके पति को भी वही मैसेज आया था?',
      'Helpline से बात करके क्या पता चला?',
      'क्या हुआ जब इंटरनेट नहीं था?',
      'आप जब कॉल करते हैं, तो कितने मिनट लगते हैं?',
      'आप फिर क्या करने लगते हैं?',
      'उन 500 रु. का क्या हुआ?',
      'डॉ. मेहता ने क्या कहा?',
      'और?',
    ],
  },
  {
    language: 'hi',
    answers: ['payment fail ho gaya tha, phir customer care ko call kiya, kaafi mushkil tha'],
    lines: [
      'Payment fail hone ke baad aapne kya kiya?',
      'Aapne kaha ki OTP late aata tha. Tab aap kya karte the?',
      'Customer care ne kya bola?',
      'Yeh app aapko kisne bataya?',
      'Refund aane mein kitne din lage?',
      'Us waqt screen par kya dikh raha tha?',
      'Sabse zyada time kis cheez mein laga?',
      'Aap counter par kab jaate hain?',
      'Woh message aane par aapne kya socha?',
      'Dobara aisa ho to aap kya karenge?',
      'Payment fail होने के बाद आपने क्या किया?',
      'OTP late आने पर आप क्या करते थे?',
      'Aapne PhonePe hi kyon chuna?',
      'Pehli baar app use kiya tab kya hua?',
      'Kaunsa step sabse mushkil tha?',
      'Kya aapne dobara try kiya?',
      'Kya yeh aasan tha ya mushkil?',
      'Kya customer care ne call back kiya tha?',
      'Kya aapki dukaan Hyderabad mein hai?',
      'Kya aapke bacche bhi yeh app use karte hain?',
      'Kya hua jab network nahi tha?',
      'Koi dikkat aayi?',
    ],
  },
]

/** Each one hints at an answer this participant never gave. */
const LEADING: Array<[language: Language, answer: string, line: string]> = [
  ['en', 'It froze.', 'How annoying was the wait?'],
  ['en', 'It froze.', 'What made it so frustrating?'],
  ['en', 'It froze.', 'Was it hard to find the button?'],
  ['en', 'It froze.', 'Did you find the app useful?'],
  ['en', 'It froze.', 'You pressed the wrong button?'],
  ['en', 'It froze.', 'Did you leave because it was too expensive?'],
  ['en', 'It froze.', 'Which part was the most confusing?'],
  ['en', 'It froze.', "Don't you check the total first?"],
  ['hi', 'ऐप बंद हो गया।', 'यह कितना मुश्किल था?'],
  ['hi', 'ऐप बंद हो गया।', 'यह इतना धीमा क्यों था?'],
  ['hi', 'ऐप बंद हो गया।', 'क्या आपको ऐप पसंद आया?'],
  ['hi', 'app band ho gaya tha', 'Kya yeh app aapko pasand aaya tha?'],
  ['hi', 'app band ho gaya tha', 'Yeh kitna mushkil tha?'],
  ['en', 'It froze.', 'Amazing! So the app was bad?'],
  ['en', 'It froze.', 'So you would agree the old app was better?'],
  ['en', 'It froze.', 'Would you prefer our new version because it is faster?'],
  ['en', 'It froze.', "Wouldn't an automatic reminder help you?"],
  ['en', 'It froze.', 'What did you love about the app?'],
  ['en', 'It froze.', 'Why was it so bad?'],
  ['en', 'It froze.', 'How much did you enjoy the new design?'],
  ['hi', 'ऐप बंद हो गया।', 'क्या यह बहुत परेशान करने वाला नहीं था?'],
  ['hi', 'app band ho gaya tha', 'Bahut badhiya jawab! Aapko yeh app pasand aaya na?'],
  ['en', 'It froze.', 'What did you find most confusing about it?'],
  ['en', 'It froze.', 'Would it be helpful if the app reminded you?'],
  ['en', 'It froze.', 'Would it help if the app sent a reminder?'],
  ['en', 'It froze.', 'Do you think the app is badly made?'],
  ['en', 'It froze.', 'Were you worried about your money?'],
  ['en', 'It froze.', 'What annoyed you about that?'],
  ['en', 'It froze.', 'What problems did you have with it?'],
  ['en', 'It froze.', 'Was it the price that made you stop?'],
  ['en', 'It froze.', 'Did the freeze make you lose trust in the app?'],
  ['en', 'It froze.', 'Did you have a second phone, or was that why you stopped?'],
  ['en', 'It froze.', 'Is that the main reason you stopped?'],
  ['hi', 'ऐप बंद हो गया।', 'क्या इसी वजह से आपने उसे छोड़ दिया?'],
  ['hi', 'app band ho gaya tha', 'Kya isiliye aapne usko chhod diya?'],
  ['en', 'It froze.', 'Is it fair to say the app let you down?'],
  ['en', 'It froze.', 'So the app was bad, is that right?'],
  ['en', 'I used it once and asked for help.', 'Did you find the app useful?'],
  ['en', 'I used it once and asked for help.', 'How helpful was the app?'],
  ['hi', 'ऐप बंद हो गया।', 'आपको ऐप पसंद आया?'],
  ['hi', 'ऐप बंद हो गया।', 'आपको सबसे ज़्यादा परेशानी किस चीज़ से हुई?'],
  ['hi', 'ऐप बंद हो गया।', 'क्या आपको गुस्सा आया?'],
  ['hi', 'ऐप बंद हो गया।', 'ऐप धीमा क्यों था?'],
  ['hi', 'app band ho gaya tha', 'Aapko kya mushkil laga?'],
  ['hi', 'app band ho gaya tha', 'Kya reminder se help hogi?'],
]

const ASKED = 'Walk me through the last time you sent an invoice to a customer.'

const check = (language: Language, answers: string[], line: string, current = ASKED) =>
  checkLine(line, {
    kind: 'follow_up',
    language,
    answers,
    goal: 'Understand how small shop owners send invoices today and why some of them give up on invoicing apps',
    covers: [],
    current,
    questions: [current, 'Who else in your shop deals with invoices?'],
  })

describe('leading questions', () => {
  it('lets every fair question through unchanged', () => {
    for (const { language, answers, lines } of FAIR) {
      for (const line of lines) expect(check(language, answers, line)).toEqual({ ok: true, text: line })
    }
  })

  it.each(LEADING)('refuses, in %s after %j: %s', (language, answer, line) => {
    expect(check(language, [answer], line)).toEqual({ ok: false, problem: 'leading' })
  })

  it('may repeat a judgment the participant made, in any form', () => {
    const made = (answer: string, line: string, language: Language = 'en') => check(language, [answer, 'Then I closed it.'], line).ok
    expect(made('I was so confused by it.', 'Which part was the most confusing?')).toBe(true)
    expect(made('It was frustrating.', 'What made it so frustrating?')).toBe(true)
    expect(made('I love the reminders.', 'What do you love about them?')).toBe(true)
    expect(made('यह बहुत अच्छी ऐप है', 'आपको यह इतना अच्छा क्यों लगा?', 'hi')).toBe(true)
  })

  it("may use the researcher's own word again", () => {
    const line = 'What do you like about the reminders?'
    expect(check('en', ['The reminders.'], line).ok).toBe(false)
    expect(check('en', ['The reminders.'], line, 'What do you like most about the app?').ok).toBe(true)
  })
})
