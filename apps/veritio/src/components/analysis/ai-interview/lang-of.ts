/** For screen readers. People also answer in another language than the interview is in. */
export function langOf(text: string): 'hi' | 'en' {
  return /\p{Script=Devanagari}/u.test(text) ? 'hi' : 'en'
}
