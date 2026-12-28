import { LANGUAGES, type Language } from '@veritio/interview-engine'
import { LANGUAGE_OPTIONS } from '@/i18n/config'

export const INTERVIEW_LANGUAGES: Record<Language, { name: string; nativeName: string; pageLanguage: string }> = {
  en: { name: 'English', nativeName: 'English', pageLanguage: 'en-US' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी', pageLanguage: 'hi' },
}

/** The interview language that goes with a page language, or null when the AI interviewer doesn't speak it. */
export function interviewLanguageFor(pageLanguage: string): Language | null {
  const base = pageLanguage.split('-')[0]
  return LANGUAGES.find((language) => language === base) ?? null
}

export function pageLanguageName(pageLanguage: string): string {
  return LANGUAGE_OPTIONS.find(({ code }) => code === pageLanguage)?.name.replace(/ \(.*\)$/, '') ?? pageLanguage
}

const DEVANAGARI = /[\u0900-\u097F]/

/** For the lang attribute. People write goals and notes in either language, whatever the interview is in. */
export function writtenIn(text: string): Language {
  return DEVANAGARI.test(text) ? 'hi' : 'en'
}
