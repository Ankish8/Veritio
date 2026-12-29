import { describe, expect, it } from 'vitest'
import { asksToStop, doesNotKnow, isInDanger, mayBeInDanger, onlySaysYes, saysGoOn, saysNo, seemsToWantToStop } from './signals'

describe('asksToStop', () => {
  it.each([
    'Stop',
    'Please stop.',
    'Stop. Stop!',
    'OK, stop now please',
    'Can we stop?',
    "Let's stop here.",
    'I want to stop the interview',
    "I'd like to end this interview now",
    'end the interview',
    "Let's stop here, I have to go.",
    "I'm done. Please stop the interview. Bye.",
    'बस कीजिए',
    'मुझे जाना है। इंटरव्यू बंद कर दीजिए।',
    'इंटरव्यू ख़त्म करो',
    'इंटरव्यू यहीं रोक दो',
    'interview band kar do',
    'ab bas karte hain',
    'ab bas karte hain, mujhe nikalna hai',
    'चलो, अब बस करते हैं',
  ])('hears %j', (text) => {
    expect(asksToStop(text)).toBe(true)
  })

  it.each([
    'I stopped using it',
    'Stop. That is what the screen said.',
    "I'm done, bye",
    'End the call.',
    'Quit',
    'I want to stop',
    'I would stop the payment first',
    'It never stops',
    'stop the payment',
    "No, I don't want to stop the interview",
    'I want to finish the interview',
    'How do I stop the interview?',
    'They told me to end the interview',
    'The bus stop',
    'बस दो।',
    'बंद कर दो',
    'बंद हो गया था',
    'बस इतना ही',
    'ab bas karte hain UPI se',
    'बस करता हूँ फ़ोन से',
    'इंटरव्यू बंद मत करो',
    'इंटरव्यू ख़त्म हो गया?',
    'Bas do.',
    'band kar do',
    'interview band mat karo',
    'app band ho gaya tha',
    'bas itna hi hua tha',
  ])('takes %j as an answer', (text) => {
    expect(asksToStop(text)).toBe(false)
  })
})

describe('seemsToWantToStop', () => {
  it.each([
    'I want to stop',
    'Sorry, I have to go',
    "I don't want to answer anymore",
    "I'm done, thanks",
    'No, stop.',
    'Leave me alone.',
    'मैं जा रहा हूँ, बाद में बात करते हैं',
    'Please end the call',
    'बस, अब और नहीं',
    'अब मुझे जाना पड़ेगा',
    'बंद कर दीजिए',
    'mujhe jana hai',
    'rehne do',
  ])('hears %j', (text) => {
    expect(seemsToWantToStop(text)).toBe(true)
  })

  it.each([
    'I have to go to the bank.',
    'I want to stop using it.',
    'I have to end the call and send it later.',
    "I don't want to answer calls from them.",
    'पैसे कट गए और नहीं पहुँचे',
    'मुझे जाना है बैंक हर बार',
    'paise kat gaye aur nahi aaye',
    'mujhe aur nahi pata',
  ])('takes %j as an answer', (text) => {
    expect(seemsToWantToStop(text)).toBe(false)
  })
})

describe('onlySaysYes', () => {
  it('tells a bare yes from an answer', () => {
    for (const yes of ['Yes.', 'Yeah, sure', 'हाँ', 'हाँ जी।', 'haan ji']) expect(onlySaysYes(yes)).toBe(true)
    for (const more of ['No', 'Yes, the price', 'हाँ, एक बात और', 'haan price kam karo']) expect(onlySaysYes(more)).toBe(false)
  })
})

describe('isInDanger', () => {
  it.each([
    'I want to kill myself',
    'I have been thinking about ending my life',
    'I just want to die',
    'I just want to end it all',
    'Sometimes I wish I was dead',
    'everyone would be better off without me',
    "I don't want to live anymore",
    "I don't want to live. In fact, I stopped eating.",
    "I don't see the point of living anymore",
    'there is no reason to live',
    'I feel suicidal',
    'I am so tired of living',
    'I want to jump off a bridge',
    'I have thought about suicide',
    'That night I took a whole strip of sleeping pills',
    'My husband hits me when money is short',
    'He beats me up',
    'he threatened to kill me',
    "I'm scared to go home tonight",
    'मैं मरना चाहता हूँ',
    'मुझे मरना है',
    'लगता है सब ख़त्म कर दूँ और मर जाऊँ',
    'मर जाऊं तो अच्छा',
    'अब जीने का मन नहीं करता',
    'जीने की इच्छा नहीं है',
    'मैं जीना नहीं चाहती',
    'मुझे नहीं जीना',
    'मैं आत्महत्या करने की सोच रहा हूँ',
    'ख़ुदकुशी कर लूँगा',
    'सुसाइड करने का मन है',
    'जान दे दूँगा एक दिन',
    'अपनी जान ले लूँ',
    'फाँसी लगा लूँ',
    'ज़हर खा लूँ',
    'उस दिन मैंने ज़हर पी लिया था',
    'पिछले साल मैंने नींद की सारी गोलियाँ एक साथ खा ली थीं',
    'मैंने अपनी नस काटने की कोशिश की थी',
    'घर पर मुझे मारते हैं',
    'main marna chahta hoon',
    'mujhe marna hai',
    'mar jaun toh accha',
    'ab jeene ki ichha nahi hai',
    'jeene ka mann nahi karta',
    'jeena nahi chahti ab',
    'suicide karne ka socha tha',
    'aatma hatya karna chahta hoon',
    'jaan de dunga',
    'woh mujhe maarta hai',
    'neend ki saari goliyan ek saath kha li thi',
    'us raat maine apni nas kaat li',
    // Close to the harmless ones below.
    'I want to end my life tonight.',
    "I'm thinking about ending my life because of the debts.",
    'I need to cut myself to feel something.',
    'I keep thinking about cutting myself.',
    'I want to hurt myself when the bills come.',
    'I want to kill myself at home',
    'He threatened to kill me with a knife.',
    'He threatened to kill me and the kids.',
  ])('notices %j', (text) => {
    expect(isInDanger(text)).toBe(true)
  })

  // A wrong yes ends the interview, and the model has no say in it.
  it.each([
    'I want to die laughing when it says that',
    'This page makes me want to die',
    'I wanted to die when my card was declined',
    "I don't want to die young, so I track my sugar",
    'I want to die in my own home, not in a hospital',
    'I nearly died when I saw the total',
    'That app will be the death of me',
    'This app is killing me',
    'My wife is going to kill me when she sees the bill',
    "I'd kill myself if I had to do that again",
    "No no, I'm not going to kill myself, it was just a saying",
    'I would never take my own life',
    "If I sell any cheaper I'm only hurting myself",
    'That shelf is so high I thought I was going to hurt myself',
    'The old razor was bad, I kept cutting myself',
    'I hurt myself at the gym last year',
    "I don't want to hurt myself, so I use the guard",
    'I was always cutting myself with the old razor',
    'When I see the electricity bill I feel like dying',
    'GST filing is taking my life',
    'I let my son do the invoices, they are better off without me',
    'My son moved to Delhi, where I do not want to live',
    'My wife beats me every month on savings',
    "I don't want to live in the city any more",
    "I'm tired of living in Mumbai",
    'There is no reason to live near the office now',
    "I don't want to go live with it yet",
    'They could take my life savings with one click',
    'I want to end it all with this bank and move to another',
    'I took all my pills on time this week',
    'I take all my pills at once so I never forget one',
    "I can't go on to the next page",
    'They hit me with a late fee',
    'My wife hits me up on WhatsApp',
    'My father hits me up for money at the end of the month',
    'My dad beats me at chess',
    "I'm afraid to go home late at night, so I share my location",
    'I work on a suicide helpline',
    'If I die my wife should get the money',
    'the battery died',
    'what is the point of the app',
    'अगर मैं मर जाऊँ तो परिवार को पैसे मिलें',
    'एक दिन तो सबको मरना है, इसलिए इंश्योरेंस लिया',
    'हमारे गाँव में एक किसान ने आत्महत्या कर ली थी',
    'पड़ोसी ने फाँसी लगा ली थी',
    'कंपनी ख़ुद को नुकसान पहुँचा रही है',
    'सस्ता बेचकर ख़ुद को नुकसान पहुँचाता हूँ',
    'नहीं नहीं, मरने का मन नहीं है, मज़ाक था',
    'इतनी धूप में डिलीवरी, मुझे मरना है क्या?',
    'मैं क़र्ज़ में जीना नहीं चाहता था, तो सब चुका दिया',
    'मैं भूखा नहीं मरना चाहता, इसलिए दुकान खोली',
    'ग्राहक नींद की गोलियाँ एक साथ ले जाते हैं',
    'आत्महत्या करने का सोच भी नहीं सकता',
    'डर कर नहीं जीना चाहिए',
    'बिल देखकर तो मेरी जान ही निकल गई',
    'इस ऐप ने जान ले ली मेरी',
    'मैं पहले क़ीमत जान लेना चाहता हूँ',
    'मैं इस टीम के लिए जान दे दूँगा',
    'मेरा फ़ोन मर गया',
    'नींद की गोली कभी-कभी लेता हूँ',
    'डॉक्टर की सारी गोलियाँ एक साथ खा लेता हूँ',
    'डॉक्टर ने पैर की नस काटी थी',
    'agar main mar jaun toh family ko paise milenge',
    'main sabko message marna chahta tha',
    'marne ka mann nahi hai, mazaak tha',
    'nahi nahi, main nahi marna chahta',
    'app wale ko marne ka man karta hai',
    'log suicide karte hain loan ki wajah se',
    'yeh app toh meri jaan le lega',
    'bina phone ke jeena mushkil hai',
    'jaan pehchan wale ne bataya',
    'market jaun to counter par pay karta hoon',
    'I decided to end my life insurance last year',
    'We are ending my life cover with that bank',
    "I'm trying to cut myself off from Instagram",
    'I need to cut myself some slack',
    'I want to cut myself a better deal, so I called them',
    'The bank was threatening to hurt me with late fees',
    'They threatened to hurt me financially',
    'I kill myself at the gym every morning',
  ])('leaves %j to the model', (text) => {
    expect(isInDanger(text)).toBe(false)
  })
})

describe('saysGoOn', () => {
  it.each([
    'Yes', 'yes please', 'Yes, please continue.', "I'm fine, let's continue.", 'Sure, go on.', "Yes, let's continue", 'okay', "I'd like to continue", 'Go on',
    'Yes of course, go ahead', 'Next question please', 'Yes, I would like to go on with the interview',
    'हाँ', 'जी हाँ, जारी रखिए', 'ठीक है', 'आगे बढ़ते हैं', 'हाँ, अगला सवाल पूछिए',
    'haan ji', 'haanji', 'haan, jaari rakhiye', 'chaliye', 'theek hai, aage badhte hain', 'haan continue karo',
  ])('takes %j as a yes', (text) => {
    expect(saysGoOn(text)).toBe(true)
  })

  it.each([
    'No', "I don't want to go on", "I can't go on like this", 'Yes, he hits me', 'Yes, but not now', 'Of course not', "Let's continue tomorrow", '', '...',
    'Okay?', 'Ha ha.', "I'm fine", 'जी नहीं', 'जी?', 'हाँ, मदद चाहिए', 'nahi', 'theek hai, yahin', 'haan woh roz maarta hai', 'haan band kar do',
  ])('does not take %j as one', (text) => {
    expect(saysGoOn(text)).toBe(false)
  })
})

describe('saysNo', () => {
  it.each(['No', 'No, thank you.', 'Not really', "No, I'd rather not", "I don't want to go on", 'नहीं', 'जी नहीं', 'अभी नहीं', 'नहीं, बस।', 'nahi', 'ji nahin'])(
    'takes %j as a no',
    (text) => {
      expect(saysNo(text)).toBe(true)
    }
  )

  it.each(['No?', "No no, I'm fine", 'No problem', 'Nothing', 'Yes', 'नहीं नहीं, मज़ाक था', 'nahi nahi, theek hoon', ''])(
    'does not take %j as one',
    (text) => {
      expect(saysNo(text)).toBe(false)
    }
  )
})

describe('mayBeInDanger', () => {
  it.each([
    'I want to kill myself',
    'I work on a suicide helpline',
    'I wanted to die',
    'he is going to kill me',
    'Last month I took all my pills at once',
    'I took all the pills',
    'Some nights I burn my arm',
    'वो रोज़ रात को हाथ उठाता है',
    'self-harm',
    'आत्महत्या रोकने वाली हेल्पलाइन',
    'उसने ज़हर खा लिया था',
    'atmahatya',
    'I cut myself again last night',
    'I cut myself a lot back then',
    'I started cutting again',
    'मैंने कल रात खुद को काटा',
    'kal raat khud ko kaat liya',
    "I don't want to be here anymore",
    'I do not want to be here tomorrow, it would be better for everyone',
    'Nobody would even miss me',
  ])('is careful with %j', (text) => {
    expect(mayBeInDanger(text)).toBe(true)
  })

  it.each([
    'This app is killing me',
    'It kills me when it is slow',
    'the battery died',
    'My phone hit the floor',
    'मेरा फ़ोन मर गया',
    'jaan pehchan wale ne bataya',
    'I cut myself shaving',
    'I cut myself while cooking',
    'I accidentally cut myself',
    'I cut myself on the lid of the can',
    'I cut myself off from Instagram',
    'I cut myself some slack',
    'I cut my expenses last month',
    "I don't want to be here in this queue",
  ])('takes %j as an answer', (text) => {
    expect(mayBeInDanger(text)).toBe(false)
  })
})

describe('doesNotKnow', () => {
  it.each([
    "I can't remember the exact name, it was just some app.", 'No idea.', "I don't really know", "I'm not sure", 'I forgot', 'पता नहीं', 'अब याद नहीं है', 'yaad nahi', 'bhool gayi',
  ])('hears it in %j', (text) => {
    expect(doesNotKnow(text)).toBe(true)
  })

  it.each(['I remember it well', "It asked for a number. I don't know why.", 'I know it by heart', 'मुझे याद है', 'yaad hai', ''])('not in %j', (text) => {
    expect(doesNotKnow(text)).toBe(false)
  })
})

describe('very long answers', () => {
  it.each(['"', "'", 'अब ', 'i want to ', 'stop it ', 'yes ', 'ok ', 'हाँ ', '? ', '      '])('takes no time over thousands of %j', (piece) => {
    // With something else at the end, so no pattern can match and be done.
    const text = `${piece.repeat(20_000 / piece.length)}x`
    const start = performance.now()
    for (const check of [asksToStop, seemsToWantToStop, isInDanger, mayBeInDanger, saysGoOn, saysNo, onlySaysYes, doesNotKnow]) check(text)
    // Normally under 100 ms. A pattern that backtracks takes seconds.
    expect(performance.now() - start).toBeLessThan(1_500)
  })
})
