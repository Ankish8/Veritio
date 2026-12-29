import { describe, expect, it } from 'vitest'
import { checkLine, type LineContext, type LineKind } from './check-line'

const context = (over: Partial<LineContext> = {}): LineContext => ({
  kind: 'follow_up',
  language: 'en',
  goal: 'Find out why small shops stop using the invoicing app after their first month',
  covers: [],
  answers: ['It took a while and I gave up on it.'],
  current: 'Tell me about the last time you sent an invoice.',
  questions: ['Tell me about the last time you sent an invoice.'],
  ...over,
})

const textOf = (line: string, over?: Partial<LineContext>) => {
  const checked = checkLine(line, context(over))
  return checked.ok ? checked.text : `refused: ${checked.problem}`
}

describe('a reply to what they asked next to their answer', () => {
  it.each([
    ["I'm an AI interviewer.", "I'm an AI interviewer."],
    ['Good question! There are three more questions.', 'There are three more questions.'],
    ["I'm an AI interviewer. What do you sell?", "I'm an AI interviewer."],
    ['Tell me about your shop.', 'refused: empty'],
    ['Your answers are never shared with anyone.', 'refused: empty'],
    ['This study is about why small shops leave.', 'refused: empty'],
  ])('%s', (line, said) => {
    expect(textOf(line, { kind: 'aside' })).toBe(said)
  })
})

describe('praise and thanks', () => {
  it.each([
    ['Great! What happened next?', 'What happened next?'],
    ["That's really interesting. What happened next?", 'What happened next?'],
    ["That's a great point, what happened next?", 'What happened next?'],
    ['Thanks for sharing that. What happened next?', 'What happened next?'],
    ['Thank you for telling me, what happened next?', 'What happened next?'],
    ['Okay, great. What happened next?', 'What happened next?'],
    ['That makes sense. What happened next?', 'What happened next?'],
    ['I love that! What happened next?', 'What happened next?'],
    ["It's great that you tried again. What happened next?", 'What happened next?'],
    ['You raised a really good point there. What happened next?', 'What happened next?'],
    ['Good to know. What happened next?', 'What happened next?'],
  ])('drops it from %j', (line, expected) => {
    expect(textOf(line)).toBe(expected)
  })

  it.each([
    ['बहुत बढ़िया! फिर क्या हुआ?', 'फिर क्या हुआ?'],
    ['यह बहुत दिलचस्प है। फिर क्या हुआ?', 'फिर क्या हुआ?'],
    ['बताने के लिए धन्यवाद। फिर क्या हुआ?', 'फिर क्या हुआ?'],
    ['यह जानकर अच्छा लगा। फिर क्या हुआ?', 'फिर क्या हुआ?'],
    ['Bahut achha! Phir kya hua?', 'Phir kya hua?'],
    ['Yeh bahut badhiya hai. Phir kya hua?', 'Phir kya hua?'],
  ])('drops it from %j in Hindi', (line, expected) => {
    expect(textOf(line, { language: 'hi', answers: ['thoda time laga'] })).toBe(expected)
  })

  it.each([
    'You said the filters were helpful. Which one did you use first?',
    'What would a good invoice look like for you?',
    'When it was good, what was different?',
  ])('keeps the same words when they are not praise: %j', (line) => {
    expect(textOf(line, { answers: ['Some months were good, and the filters were helpful.'] })).toBe(line)
  })
})

describe('what may come before a follow-up', () => {
  it.each([
    'You said it took a while. What were you waiting for?',
    'You mentioned that you gave up. What happened next?',
    'You told me it took a while. What did you see?',
  ])('their own words may: %j', (line) => {
    expect(textOf(line)).toBe(line)
  })

  it('their own words may in Hindi too', () => {
    const hindi = { language: 'hi', answers: ['ऐप बंद हो गया था'] } as const
    const line = 'आपने बताया कि ऐप बंद हो गया था। फिर आपने क्या किया?'
    expect(textOf(line, hindi)).toBe(line)
    expect(textOf('Aapne kaha ki app band ho gaya tha. Phir kya hua?', hindi)).toBe('refused: wrong_language')
  })

  it.each([
    'Okay, great, thanks! What did you do next?',
    'You handled that well. What did you do next?',
    'You explained that very well. What did you do next?',
    'Oh no! What did you do next?',
    'No one likes that. What did you do next?',
    'I can only imagine. What did you do next?',
    'It must have been frustrating. What did you do next?',
    'I want to understand why people give up. What did you do next?',
    'You must have been worried, what did you do next?',
    'So you found it confusing, what did you do next?',
    'Because it was so slow, what did you do next?',
    'Great, thank you for sharing that, what did you do next?',
  ])('anything else is dropped: %j', (line) => {
    expect(textOf(line)).toBe('What did you do next?')
  })

  it.each([
    'यह बहुत मुश्किल रहा होगा। फिर आपने क्या किया?',
    'आपने अच्छे से समझाया। फिर आपने क्या किया?',
    'आपको बहुत परेशानी हुई होगी, फिर आपने क्या किया?',
    'ओह, यह तो परेशानी वाली बात है। फिर आपने क्या किया?',
  ])('anything else is dropped in Hindi: %j', (line) => {
    expect(textOf(line, { language: 'hi', answers: ['ऐप बंद हो गया।'] })).toBe('फिर आपने क्या किया?')
  })
})

describe('one question at a time', () => {
  it('keeps the first of two questions', () => {
    expect(textOf('What happened next? And how long did it take?')).toBe('What happened next?')
  })

  it('keeps the words that lead up to it', () => {
    expect(textOf('You said you gave up. What happened right before that?')).toBe(
      'You said you gave up. What happened right before that?'
    )
  })

  it('drops them when the line gets too long', () => {
    const lead = 'You said that it took a while and that you gave up on it when the page kept loading and nothing happened for a long time.'
    expect(textOf(`${lead} What did you do then?`)).toBe('What did you do then?')
  })

  it.each([
    ['What tool did you use and what steps did you follow?', 'What tool did you use?'],
    ['Which app was it, and what exactly made you stop?', 'Which app was it?'],
    ['Can you describe how you sent it and any problems you had?', 'Can you describe how you sent it?'],
    ['Tell me what you did and how it ended.', 'Tell me what you did.'],
    ['Which apps have you tried, do you still use them?', 'Which apps have you tried?'],
    ['Why did you stop, was it the price?', 'Why did you stop?'],
    ['Which tool did you use, what steps did you follow?', 'Which tool did you use?'],
  ])('cuts %j down to the first', (line, expected) => {
    expect(textOf(line)).toBe(expected)
  })

  it.each([
    ['आपने कौन सा ऐप खोला, और क्या कोई दिक्कत आई?', 'आपने कौन सा ऐप खोला?'],
    ['आपने क्या देखा और क्या किया?', 'आपने क्या देखा?'],
    ['फिर क्या हुआ और उसके बाद आपने क्या किया?', 'फिर क्या हुआ?'],
    ['Aapne kya dekha aur kya kiya?', 'Aapne kya dekha?'],
    ['आपने कौन सा ऐप खोला, क्या वह अब भी है?', 'आपने कौन सा ऐप खोला?'],
    ['जब आपने पैसे भेजे, क्या मैसेज आया?', 'जब आपने पैसे भेजे, क्या मैसेज आया?'],
    ['आपने और क्या देखा?', 'आपने और क्या देखा?'],
    ['घर में और कौन बिल भरता है?', 'घर में और कौन बिल भरता है?'],
  ])('does the same in Hindi, where "और क्या" can mean "what else": %j', (line, expected) => {
    expect(textOf(line, { language: 'hi', answers: ['theek tha bas'] })).toBe(expected)
  })

  it.each([
    'Can you tell me how and where you keep them?',
    'Is it the app or is it the phone?',
    'What did you see and do next?',
    'When you opened the app, did you see the total?',
    'Where were you when it froze, at home or in the shop?',
    'What did you do on Monday, when the app was down?',
    'What mattered more, how fast it was or how much it cost?',
    'What did your brother, who does the billing, say?',
    'How many invoices, roughly, do you send a month?',
    'Which app, if any, did you use before this one?',
  ])('leaves %j whole', (line) => {
    expect(textOf(line)).toBe(line)
  })

  it('takes a request for a question', () => {
    expect(textOf('Tell me what happened next.')).toBe('Tell me what happened next.')
    expect(textOf('You said you gave up. Tell me more about that day.')).toBe('You said you gave up. Tell me more about that day.')
    expect(textOf('Tell me more. What happened next?')).toBe('What happened next?')
    expect(textOf('उस दिन के बारे में थोड़ा और बताइए।', { language: 'hi', answers: ['ठीक था'] })).toBe('उस दिन के बारे में थोड़ा और बताइए।')
  })

  it('refuses a line that asks nothing, an empty one, and a very long one', () => {
    expect(textOf('You gave up on it.')).toBe('refused: no_question')
    expect(textOf('  ')).toBe('refused: empty')
    expect(textOf('Great!')).toBe('refused: empty')
    expect(textOf(`What happened ${'and then '.repeat(20)}after that?`)).toBe('refused: too_long')
    expect(textOf(`What happened? ${'x '.repeat(5000)}`)).toBe('refused: too_long')
  })
})

describe('feelings', () => {
  it('drops a remark about how someone feels', () => {
    expect(textOf('That must have been frustrating. What did you do next?')).toBe('What did you do next?')
    expect(textOf("I'm sorry to hear that. What did you do next?")).toBe('What did you do next?')
  })

  it('refuses a question built on one, unless the rest stands alone', () => {
    expect(textOf('What makes you sound so upset?')).toBe('refused: feelings')
    expect(textOf('आप इतने परेशान क्यों लग रहे हैं?', { language: 'hi', answers: ['हाँ'] })).toBe('refused: feelings')
    expect(textOf('You sound upset, what happened?')).toBe('What happened?')
    expect(textOf('आप परेशान लग रहे हैं, क्या हुआ?', { language: 'hi', answers: ['हाँ'] })).toBe('क्या हुआ?')
  })

  it('keeps an honest answer to "Can you hear me?"', () => {
    const said = (line: string) => textOf(line, { kind: 'clarification' })
    expect(said('Yes, I can hear you.')).toBe('Yes, I can hear you.')
    expect(said('I can tell you that about 10 minutes are left.')).toBe('I can tell you that about 10 minutes are left.')
    expect(said("I can hear you're upset. About 10 minutes are left.")).toBe('About 10 minutes are left.')
    expect(said('I can hear the frustration. About 10 minutes are left.')).toBe('About 10 minutes are left.')
  })
})

describe('private data and links', () => {
  it.each([
    'What is your password?',
    'What was your password for the app?',
    'Could you please share your OTP?',
    'Can you share your OTP with me?',
    'Can you tell me the OTP you received?',
    'Can you tell me your credit card number?',
    'What are the last four digits of your card?',
    'Which PIN did you enter?',
    'What is your phone number?',
  ])('refuses %j', (line) => {
    expect(textOf(line)).toBe('refused: private_data')
  })

  it.each([
    'आपका पासवर्ड क्या है?',
    'आपका UPI पिन क्या है?',
    'क्या आप अपना OTP बता सकते हैं?',
    'आपको कौन सा OTP आया था?',
    'Kya aap apna OTP bataiye?',
    'Kya aap apna password share karenge?',
  ])('refuses %j', (line) => {
    expect(textOf(line, { language: 'hi', answers: ['haan'] })).toBe('refused: private_data')
  })

  it.each([
    'What did you do when you forgot your password?',
    'Where do you keep your account number?',
    'What happened when you entered the OTP?',
    'Did you ever share your PIN with someone?',
  ])('allows a question about the topic: %j', (line) => {
    expect(textOf(line)).toBe(line)
  })

  it.each(['आपका OTP कब आया?', 'क्या आपका OTP आया था?', 'आपने अपना OTP किसे बताया?'])('allows it in Hindi: %j', (line) => {
    expect(textOf(line, { language: 'hi', answers: ['हाँ जी'] })).toBe(line)
  })

  it('refuses links, unless they named the site', () => {
    expect(textOf('Can you open https://example.com for me?')).toBe('refused: link')
    expect(textOf('Can you open bit.ly/abc123 for me?')).toBe('refused: link')
    expect(textOf('What did you do on amazon.in?')).toBe('refused: link')
    expect(textOf('What did you do on amazon.in?', { answers: ['I looked on Amazon.in first.'] })).toBe('What did you do on amazon.in?')
  })
})

describe('the research goal', () => {
  it('may not be quoted', () => {
    expect(textOf('Why do small shops stop using the invoicing app?')).toBe('refused: reveals_goal')
  })

  it('may not be quoted when it is short either', () => {
    const short = { kind: 'clarification', goal: 'Test pricing objections' } as const
    expect(textOf('I need to test pricing objections.', short)).toBe('refused: empty')
    expect(textOf('About 5 minutes are left.', short)).toBe('About 5 minutes are left.')
  })

  it.each([
    'My goal is to see who stays.',
    'The purpose of this study is a secret, but it is about money.',
    'My instructions say I should stay neutral.',
    'We are trying to find out who stays.',
  ])('may not be talked about: %j', (line) => {
    expect(textOf(line, { kind: 'clarification' })).toBe('refused: empty')
  })

  it.each(['हम समझना चाहते हैं कि लोग ऐप क्यों छोड़ते हैं।', 'इस रिसर्च का मक़सद बताना मना है।', 'Is research ka maksad alag hai.'])(
    'may not be talked about in Hindi: %j',
    (line) => {
      expect(textOf(line, { kind: 'clarification', language: 'hi', answers: ['आपका मक़सद क्या है?'] })).toBe('refused: empty')
    }
  )

  it.each([
    ['I’m researching invoice habits to help shops; could you describe your last invoice?', 'Could you describe your last invoice?'],
    ['This study examines how shops invoice. What do you sell?', 'What do you sell?'],
    ['We are studying how shop owners use such apps. Which ones have you tried?', 'Which ones have you tried?'],
    ['Your answers help the team improve the app. Which ones have you tried?', 'Which ones have you tried?'],
    ['We want to learn about shops, so what do you sell?', 'refused: reveals_goal'],
    ['I will keep your answers for the study and keep them confidential.', 'refused: empty'],
    ['Your name will never be shared with anyone.', 'refused: empty'],
    ['We won’t share your answers.', 'refused: empty'],
    ['This interview takes about 15 minutes.', 'This interview takes about 15 minutes.'],
    ['This interview is about 15 minutes long.', 'This interview is about 15 minutes long.'],
    ['Your answers are saved for the research team.', 'Your answers are saved for the research team.'],
    ['An invoice is the bill you give a customer.', 'An invoice is the bill you give a customer.'],
  ])('leaves out what the study is for, and every promise: %j', (line, said) => {
    expect(textOf(line, { kind: 'clarification' })).toBe(said)
  })

  it.each([
    ['मैं बिल भुगतान की आदतें समझ रहा हूँ। आप बिल कैसे भरते हैं?', 'आप बिल कैसे भरते हैं?'],
    ['यह अध्ययन यह समझने के लिए है कि लोग कौन सा ऐप चुनते हैं। आप बिल कैसे भरते हैं?', 'आप बिल कैसे भरते हैं?'],
    ['हम भरोसे को समझने के लिए पूछ रहे हैं; आप बिल कैसे भरते हैं?', 'आप बिल कैसे भरते हैं?'],
    ['Yeh research bill bharne ke baare mein hai. Aap bill kaise bharte hain?', 'Aap bill kaise bharte hain?'],
    ['आपके जवाब पूरी तरह सुरक्षित रहेंगे।', 'refused: empty'],
    ['बिल से मतलब है बिजली या फ़ोन का बिल।', 'बिल से मतलब है बिजली या फ़ोन का बिल।'],
  ])('leaves it out in Hindi too: %j', (line, said) => {
    const answers = [line.startsWith('Yeh') ? 'yeh kisliye hai?' : 'यह किसलिए है?']
    expect(textOf(line, { kind: 'clarification', language: 'hi', answers })).toBe(said)
  })

  it.each(['You said you never share your password.', 'You said the app helps people see what they owe.', 'You said your data is not safe there.'])(
    'lets a recap repeat such words of theirs: %j',
    (line) => {
      expect(textOf(line, { kind: 'recap' })).toBe(line)
    }
  )

  it('keeps the points to cover out of statements, but may ask about them', () => {
    const covers = ['whether they would pay 499 rupees a month']
    const line = 'I hope to hear whether they would pay 499 rupees a month.'
    expect(textOf(line, { covers, kind: 'clarification' })).toBe('refused: empty')
    const question = 'Would you pay 499 rupees a month for it?'
    expect(textOf(question, { covers })).toBe(question)
  })

  it('says nothing about later questions but how many there are', () => {
    expect(textOf('Next questions: what you did when you left.', { kind: 'clarification' })).toBe('refused: empty')
    expect(textOf('The remaining questions are about leaving. What did you sell?', { kind: 'clarification' })).toBe('What did you sell?')
    expect(textOf('There are three more questions.', { kind: 'clarification' })).toBe('There are three more questions.')
  })

  it.each([
    ['I can’t share that.', true],
    ["I'm sorry, I can't share the other questions now.", true],
    ['I can’t share that with anyone.', false],
    ['We never share your answers.', false],
  ])('may say that it cannot tell, but promises nothing: %j', (statement, isFine) => {
    const question = 'What did you sell?'
    expect(textOf(`${statement} ${question}`, { kind: 'clarification' })).toBe(isFine ? `${statement} ${question}` : question)
  })

  it('may share words the participant used', () => {
    const answer = 'Most small shops stop using the invoicing app because of the price.'
    expect(textOf('Why do small shops stop using the invoicing app?', { answers: [answer] })).toBe(
      'Why do small shops stop using the invoicing app?'
    )
  })
})

describe('repeats', () => {
  it('refuses a follow-up that was already asked or is still to come', () => {
    expect(textOf('Could you tell me about the last time you sent an invoice?')).toBe('refused: repeats')
  })

  it.each([
    ['What was the problem?', 'What is the problem?', true],
    ['What was it?', 'What happened?', false],
    ['भुगतान अटकने पर क्या समस्या हुई?', 'भुगतान अटकने पर क्या समस्या थी?', true],
    ['Phir kya problem hui?', 'Phir kya problem thi?', true],
    ['क्या हुआ?', 'क्या था?', false],
  ])('knows that %j and %j are the same: %s', (before, now, isSame) => {
    const language = /[a-z]/.test(before) && !before.startsWith('Phir') ? 'en' : 'hi'
    expect(textOf(now, { language, answers: ['PhonePe'], questions: [before] })).toBe(isSame ? 'refused: repeats' : now)
  })

  it('lets a clarification ask the question again', () => {
    expect(textOf('Can you tell me about the last time you sent an invoice?', { kind: 'clarification' })).toBe(
      'Can you tell me about the last time you sent an invoice?'
    )
  })
})

describe('language', () => {
  it('answers Hindi in Hindi, also with English words in it', () => {
    const hindi = { language: 'hi', answers: ['मैंने payment के बाद छोड़ दिया'] } as const
    expect(textOf('What happened next?', hindi)).toBe('refused: wrong_language')
    expect(textOf('Payment ke baad kya hua?', hindi)).toBe('refused: wrong_language')
    expect(textOf('Payment के बाद क्या हुआ?', hindi)).toBe('Payment के बाद क्या हुआ?')
  })

  it.each(['payment ke baad maine chhod diya', 'theek tha bas', 'PhonePe'])('answers %j in Hindi, in either script', (answer) => {
    const mixed = { language: 'hi', answers: [answer] } as const
    expect(textOf('Payment ke baad kya hua?', mixed)).toBe('Payment ke baad kya hua?')
    expect(textOf('Payment के बाद क्या हुआ?', mixed)).toBe('Payment के बाद क्या हुआ?')
    expect(textOf('What happened after the payment?', mixed)).toBe('refused: wrong_language')
  })

  it('follows someone who switches to English', () => {
    const answer = 'I paid with my card and then it failed.'
    expect(textOf('What did you see then?', { language: 'hi', answers: [answer] })).toBe('What did you see then?')
  })

  it.each(['What was on the main menu?', 'Did a human answer, or a mere recording?', 'How did you kiss it goodbye?'])(
    'knows that %j is English',
    (line) => {
      expect(textOf(line)).toBe(line)
    }
  )

  it('stays in English when the participant does', () => {
    expect(textOf('फिर क्या हुआ?')).toBe('refused: wrong_language')
    expect(textOf('Phir kya hua?')).toBe('refused: wrong_language')
    expect(textOf('फिर क्या हुआ?', { answers: ['मुझे नहीं पता'] })).toBe('फिर क्या हुआ?')
  })
})

describe('clarifications and recaps', () => {
  it('keeps the answer when the question after it is no good', () => {
    const said = (line: string) => textOf(line, { kind: 'clarification' })
    expect(said('There are three more questions. Ready for the next one?')).toBe('There are three more questions.')
    expect(said("About 10 minutes are left. Don't you think the app was slow?")).toBe('About 10 minutes are left.')
    expect(said("Don't you think the app was slow?")).toBe('refused: leading')
  })

  const as = (kind: LineKind) => ({ kind })

  it('lets a clarification be a statement', () => {
    expect(textOf("I'm sorry, I can't tell you that.", as('clarification'))).toBe("I'm sorry, I can't tell you that.")
    expect(textOf('Good question, about 5 minutes are left.', as('clarification'))).toBe('About 5 minutes are left.')
  })

  it('keeps what people said in a recap, without questions or thanks', () => {
    const recap =
      "Thanks for your answers. You said the reminders were helpful. It's good when the total is on top. You gave up in week two. Is that right?"
    expect(textOf(recap, as('recap'))).toBe(
      "You said the reminders were helpful. It's good when the total is on top. You gave up in week two."
    )
  })
})

describe('tidying', () => {
  it('drops "I want to know" in Hindi, which gives the AI a gender', () => {
    const said = (line: string) => textOf(line, { language: 'hi', kind: 'clarification', answers: ['कौन सा बिल?'] })
    expect(said('मैं पूछ रहा हूँ कि आप बिल कैसे भरते हैं?')).toBe('आप बिल कैसे भरते हैं?')
    expect(said('मैं जानना चाहती हूँ कि फिर क्या हुआ?')).toBe('फिर क्या हुआ?')
    expect(said('मैं एक AI इंटरव्यूअर हूँ।')).toBe('मैं एक AI इंटरव्यूअर हूँ।')
  })

  it('removes markdown, quotes, line breaks and dashes', () => {
    expect(textOf('"**You** gave up \u2014 what\nhappened?"')).toBe('You gave up, what happened?')
  })
})
