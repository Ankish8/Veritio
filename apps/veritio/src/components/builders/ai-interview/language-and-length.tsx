'use client'

import { LANGUAGES, type Language } from '@veritio/interview-engine'
import { SettingSelect } from '@/components/builders/shared/settings'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { useAiInterviewActions, useAiInterviewGuide } from '@/stores/study-builder'
import { INTERVIEW_LANGUAGES } from './guide-language'
import { LanguageHint } from './language-hint'

const { min, max, step } = GUIDE_LIMITS.minutes
const LENGTHS = Array.from({ length: (max - min) / step + 1 }, (_, index) => min + index * step)

const LANGUAGE_OPTIONS = LANGUAGES.map((language) => {
  const { name, nativeName } = INTERVIEW_LANGUAGES[language]
  return { value: language, label: name === nativeName ? name : `${name} (${nativeName})` }
})

export function LanguageAndLength({ isReadOnly }: { isReadOnly?: boolean }) {
  const { language, minutes } = useAiInterviewGuide()
  const { updateGuide } = useAiInterviewActions()
  // A guide can also come from somewhere else and have, say, 12 minutes
  const lengths = [...new Set([...LENGTHS, minutes])].sort((a, b) => a - b)

  return (
    <div className="space-y-4">
      <div className="grid gap-6 sm:grid-cols-2">
        <SettingSelect<Language>
          id="interview-language"
          label="Interview language"
          description="Write your questions in this language. People can answer in English, Hindi or a mix of both."
          options={LANGUAGE_OPTIONS}
          value={language}
          onValueChange={(next) => updateGuide({ language: next })}
          disabled={isReadOnly}
        />
        <SettingSelect
          id="interview-minutes"
          label="Length"
          description="Breaks don't count. The AI interviewer wraps up when the time is over."
          options={lengths.map((length) => ({ value: String(length), label: `${length} minutes` }))}
          value={String(minutes)}
          onValueChange={(next) => updateGuide({ minutes: Number(next) })}
          disabled={isReadOnly}
        />
      </div>
      {!isReadOnly && <LanguageHint choosing="interview" selectId="interview-language" />}
    </div>
  )
}
