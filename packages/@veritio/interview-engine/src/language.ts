/** Tells Hindi from English, also when Hindi is written in Latin letters. */

import type { Language } from './guide'
import { countWords, wholeWords } from './words'

/** Everyday Hindi words that are not English words as well, so no "main" or "mere". */
const HINDI_IN_LATIN_LETTERS = wholeWords(
  'kya|kyun|kyon|kyunki|kyonki|kaise|kaisa|kaisi|kab|kaun|kaunsa|kaunsi|kahan|kitna|kitne|kitni|kuch|kisi|kisne|kisko',
  'hai|hain|tha|thi|hua|hui|gaya|gaye|gayi|kiya|kiye|karta|karte|karti|karna|karke|karo|kariye|raha|rahe|rahi|bataiye|batao|bataya',
  'aap|aapne|aapko|aapka|aapke|aapki|maine|mujhe|mera|meri|humne|humein|yeh|woh|uske|uska|uski|iska|iske|iski',
  'koi|kis|jaise|paise|paisa|wapas|mila|mile|mili|aaya|aaye|aayi',
  'ka|ke|ki|mein|aur|lekin|phir|nahi|nahin|bhi|haan|theek|thik|thoda|thode|thodi|bahut|abhi|wala|wale|wali|yaar'
)

export function isHindi(text: string): boolean {
  return countHindiLetters(text) > 0 || HINDI_IN_LATIN_LETTERS.test(text)
}

/**
 * A line belongs in the study's language, unless the participant uses the other
 * one. Someone who writes Hindi script gets Hindi script back.
 */
export function isWrongLanguage(line: string, answer: string, studyLanguage: Language): boolean {
  if (studyLanguage === 'en') return isHindi(line) && !isHindi(answer)
  if (countHindiLetters(answer) > countLetters(answer) / 2 && countHindiLetters(line) === 0) return true
  // One word, like the name of an app, does not mean they switched to English.
  const answeredInEnglish = !isHindi(answer) && countWords(answer) >= 4
  return !isHindi(line) && !answeredInEnglish
}

function countHindiLetters(text: string): number {
  return text.match(/\p{Script=Devanagari}/gu)?.length ?? 0
}

function countLetters(text: string): number {
  return text.match(/[\p{L}\p{M}]/gu)?.length ?? 0
}
