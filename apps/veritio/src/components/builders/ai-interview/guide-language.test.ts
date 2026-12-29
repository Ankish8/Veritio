import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '@veritio/interview-engine'
import { SUPPORTED_LOCALES } from '@/i18n/config'
import { INTERVIEW_LANGUAGES, interviewLanguageFor, pageLanguageName, writtenIn } from './guide-language'

describe('interviewLanguageFor', () => {
  it('knows the page languages the AI interviewer speaks', () => {
    expect(interviewLanguageFor('en-US')).toBe('en')
    expect(interviewLanguageFor('en-GB')).toBe('en')
    expect(interviewLanguageFor('hi')).toBe('hi')
    expect(interviewLanguageFor('hi-Latn')).toBe('hi')
  })

  it('has no match for the others', () => {
    expect(interviewLanguageFor('es')).toBeNull()
    expect(interviewLanguageFor('')).toBeNull()
  })

  it('offers a page language for every interview language that fits', () => {
    for (const language of LANGUAGES) {
      const { pageLanguage } = INTERVIEW_LANGUAGES[language]
      expect(SUPPORTED_LOCALES).toContain(pageLanguage)
      expect(interviewLanguageFor(pageLanguage)).toBe(language)
    }
  })
})

describe('pageLanguageName', () => {
  it('leaves out the region', () => {
    expect(pageLanguageName('en-US')).toBe('English')
    expect(pageLanguageName('zh')).toBe('Chinese')
    expect(pageLanguageName('hi-Latn')).toBe('Hinglish')
  })

  it('falls back to the code', () => {
    expect(pageLanguageName('xx')).toBe('xx')
  })
})

describe('writtenIn', () => {
  it('goes by the letters', () => {
    expect(writtenIn('आपने पिछला बिल कैसे भरा?')).toBe('hi')
    expect(writtenIn('UPI से बिल')).toBe('hi')
    expect(writtenIn('How did you pay?')).toBe('en')
    expect(writtenIn('')).toBe('en')
  })
})
