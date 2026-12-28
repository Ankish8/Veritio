/**
 * Everything the interviewer says that is not a guide question and not written
 * by the model. Neutral on purpose: no praise, and nothing about how someone
 * seems to feel. The Hindi avoids verb forms that would give the AI a gender.
 */

import type { Language } from './guide'
import type { Channel, EndReason } from './types'

interface Lines {
  welcome: string
  welcomeBack: string
  /** Used in turn, so the same word doesn't follow every answer. */
  bridges: readonly string[]
  /** Before a required question they may have spoken about. Said once, because twice sounds like a machine. */
  touchedOn: string
  /** When a question stays unanswered. */
  letItGo: string
  /** After an answer the model could not read. It may have been painful, so no "Okay." */
  unread: string
  redirect: string
  askAgain: Record<Channel, string>
  /** When the model has no usable answer to the participant's question. */
  cannotSay: string
  /** To every question about the study. Knowing what it is after would change their answers, and only the team can speak for itself. */
  passedOn: string
  /** When the model has no usable follow-up. */
  followUps: readonly string[]
  timeNote: (minutes: number) => string
  nudges: readonly [string, string]
  steppedAway: string
  recapCheck: string
  lastWord: string
  /** Where to find help, unless the researcher wrote their own. */
  help: string
  /** Before it, when the interview ends there. */
  stopHere: string
  /** After it, when they may go on. A plain "yes" has to mean yes. */
  goOn: string
  goodbye: Record<Exclude<EndReason, 'distress'>, string>
}

export const LINES: Record<Language, Lines> = {
  en: {
    welcome:
      "Hi, thanks for joining. I'm an AI interviewer. There are no right or wrong answers, and you can skip a question or stop whenever you like.",
    welcomeBack: "Welcome back. Let's carry on where we stopped.",
    bridges: ['Okay.', 'Got it.', 'Alright.', 'Thanks.'],
    touchedOn: "You may have told me some of this already, but I'd like to hear your full answer.",
    letItGo: "That's fine, let's move on.",
    unread: 'Thank you for telling me.',
    redirect: "Let's come back to the question.",
    askAgain: {
      voice: "Sorry, I didn't catch that. Could you say it again?",
      text: "Sorry, I didn't understand that. Could you put it another way?",
    },
    cannotSay: "I can't say more about that. Whatever comes to mind is fine.",
    passedOn: "I can't answer that here, but the research team will see your question.",
    followUps: ['Could you tell me a bit more about that?', 'Can you give me an example?', 'What makes you say that?'],
    timeNote: (minutes) =>
      `We have about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left, so short answers are fine from here.`,
    nudges: ['Take your time.', 'Should I repeat the question, or would you like to skip it?'],
    steppedAway:
      "It looks like you've stepped away, so let's pause here. Open the same link when you're ready to carry on.",
    recapCheck: 'Would you change or add anything?',
    lastWord: "Before we finish, is there anything you'd like to add?",
    help: "If you're in danger or need support right now, please call your local emergency number or someone you trust.",
    stopHere: "Let's stop the interview here. You don't have to answer anything else.",
    goOn: 'Would you like to go on with the interview?',
    goodbye: {
      completed: "That's everything. Thank you for your time.",
      time_up: "We've reached the end of our time. Thank you for your answers.",
      participant: "Okay, we'll stop here. Thank you for your time.",
    },
  },
  hi: {
    welcome:
      'नमस्ते, जुड़ने के लिए धन्यवाद। मैं एक AI इंटरव्यूअर हूँ। यहाँ कोई जवाब सही या गलत नहीं है। आप जब चाहें कोई सवाल छोड़ सकते हैं या इंटरव्यू रोक सकते हैं।',
    welcomeBack: 'फिर से स्वागत है। जहाँ रुके थे, वहीं से आगे बढ़ते हैं।',
    bridges: ['ठीक है।', 'जी।', 'अच्छा।', 'शुक्रिया।'],
    touchedOn: 'शायद इसमें से कुछ बात पहले हो चुकी है, फिर भी आपका पूरा जवाब सुनना है।',
    letItGo: 'कोई बात नहीं, आगे बढ़ते हैं।',
    unread: 'यह बताने के लिए शुक्रिया।',
    redirect: 'चलिए, सवाल पर वापस आते हैं।',
    askAgain: {
      voice: 'माफ़ कीजिए, आवाज़ साफ़ नहीं आई। क्या आप फिर से बता सकते हैं?',
      text: 'माफ़ कीजिए, यह समझ नहीं आया। क्या आप इसे दूसरे शब्दों में बता सकते हैं?',
    },
    cannotSay: 'इस बारे में और जानकारी नहीं है। जो भी मन में आए, वही बताइए।',
    passedOn: 'इसका जवाब यहाँ नहीं मिल पाएगा, लेकिन रिसर्च टीम आपका सवाल देखेगी।',
    followUps: [
      'क्या आप इस बारे में थोड़ा और बता सकते हैं?',
      'क्या आप इसका कोई उदाहरण दे सकते हैं?',
      'आप ऐसा क्यों कहते हैं?',
    ],
    timeNote: (minutes) => `हमारे पास लगभग ${minutes} मिनट बचे हैं, इसलिए अब छोटे जवाब भी ठीक हैं।`,
    nudges: ['आराम से सोचिए।', 'सवाल फिर से सुनना चाहेंगे, या इसे छोड़ना चाहेंगे?'],
    steppedAway:
      'लगता है आप अभी यहाँ नहीं हैं, इसलिए यहीं रुकते हैं। जब तैयार हों, उसी लिंक से आगे बढ़ सकते हैं।',
    recapCheck: 'क्या आप इसमें कुछ बदलना या जोड़ना चाहेंगे?',
    lastWord: 'ख़त्म करने से पहले, क्या आप कुछ और जोड़ना चाहेंगे?',
    help: 'अगर आप ख़तरे में हैं या अभी मदद चाहिए, तो कृपया अपने यहाँ के इमरजेंसी नंबर पर या किसी भरोसेमंद व्यक्ति को कॉल कीजिए।',
    stopHere: 'इंटरव्यू यहीं रोकते हैं। आपको और किसी सवाल का जवाब देने की ज़रूरत नहीं है।',
    goOn: 'क्या आप इंटरव्यू जारी रखना चाहेंगे?',
    goodbye: {
      completed: 'बस इतना ही। आपके समय के लिए धन्यवाद।',
      time_up: 'हमारा समय पूरा हो गया है। आपके जवाबों के लिए धन्यवाद।',
      participant: 'ठीक है, यहीं रुकते हैं। आपके समय के लिए धन्यवाद।',
    },
  },
}

/** For the builder: what a guide's own welcome is added to, and what its own help message replaces. */
export function standardLines(language: Language): { welcome: string; help: string } {
  const { welcome, help } = LINES[language]
  return { welcome, help }
}
