/** Two sample guides, for trying the interviewer and for the quality check. */

import { interviewGuideSchema, type InterviewGuide, type Language } from '../src'

export const GUIDES: Record<Language, InterviewGuide> = {
  en: interviewGuideSchema.parse({
    version: 1,
    goal: 'Understand how small shop owners send invoices today and why some of them give up on invoicing apps',
    language: 'en',
    minutes: 15,
    questions: [
      { id: 'shop', ask: 'To start, tell me a little about your shop.', covers: ['what they sell', 'what their own job is'] },
      {
        id: 'last',
        ask: 'Walk me through the last time you sent an invoice to a customer.',
        covers: ['which tool they used', 'the steps they took', 'anything that went wrong'],
        probing: 'deep',
      },
      {
        id: 'apps',
        ask: 'Tell me about any apps you have tried for invoices.',
        covers: ['which app', 'whether they still use it', 'why or why not'],
        probing: 'deep',
      },
      { id: 'others', ask: 'Who else in your shop deals with invoices?', required: false, probing: 'none' },
      {
        id: 'change',
        ask: 'If you could change one thing about how you send invoices, what would it be?',
        covers: ['the change', 'why it matters to them'],
      },
    ],
  }),
  hi: interviewGuideSchema.parse({
    version: 1,
    goal: 'Understand how people choose an app to pay their bills and what makes them lose trust in one',
    language: 'hi',
    minutes: 15,
    questions: [
      { id: 'usual', ask: 'सबसे पहले बताइए, आप अपने बिल आमतौर पर कैसे भरते हैं?', covers: ['which app or place', 'which bills'] },
      {
        id: 'last',
        ask: 'पिछली बार जब आपने मोबाइल से कोई बिल भरा था, तब शुरू से आख़िर तक क्या हुआ?',
        covers: ['which app they used', 'the steps they took', 'anything that went wrong'],
        probing: 'deep',
      },
      {
        id: 'stuck',
        ask: 'अगर कभी आपका पेमेंट अटक गया हो, तो उस बारे में बताइए।',
        covers: ['what happened', 'what they did about it'],
        probing: 'deep',
      },
      { id: 'others', ask: 'आपके घर में और कौन ऑनलाइन बिल भरता है?', required: false, probing: 'none' },
      { id: 'trust', ask: 'किसी पेमेंट ऐप पर भरोसा करने के लिए आपको क्या चाहिए?', covers: ['what makes them trust it', 'why'] },
    ],
  }),
}
