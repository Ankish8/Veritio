'use client'

import { Languages } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/sonner'
import { useAiInterviewActions, useAiInterviewGuide } from '@/stores/study-builder'
import { useStudyMetaStore } from '@/stores/study-meta-store'
import { INTERVIEW_LANGUAGES, interviewLanguageFor, pageLanguageName } from './guide-language'

interface LanguageHintProps {
  /** What people are choosing the language for. The fix changes the other side, because this is what they want. */
  choosing: 'interview' | 'page'
  /** Gets the focus when the hint goes away */
  selectId: string
}

export function LanguageHint({ choosing, selectId }: LanguageHintProps) {
  const { language } = useAiInterviewGuide()
  const { updateGuide } = useAiInterviewActions()
  const pageLanguage = useStudyMetaStore((state) => state.meta.language)
  const setPageLanguage = useStudyMetaStore((state) => state.setLanguage)

  const fitting = interviewLanguageFor(pageLanguage)
  if (fitting === language) return null

  const page = pageLanguageName(pageLanguage)
  const interview = INTERVIEW_LANGUAGES[language].name
  const changesInterview = choosing === 'page' && fitting !== null

  const handleFix = () => {
    if (changesInterview) {
      updateGuide({ language: fitting })
      toast.success(`The interview is now in ${INTERVIEW_LANGUAGES[fitting].name}`, {
        description: 'Your questions stay as you wrote them.',
      })
    } else {
      setPageLanguage(INTERVIEW_LANGUAGES[language].pageLanguage)
      toast.success(`The page is now in ${interview}`, { description: 'Your own texts in Study Flow stay as you wrote them.' })
    }
    document.getElementById(selectId)?.focus()
  }

  return (
    <div role="status" className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-3 text-sm sm:flex-row sm:items-center">
      <p className="flex flex-1 items-start gap-2">
        <Languages className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          The interview is in {interview}, but the buttons and fixed texts around it are in {page}.
          {!fitting && ' The AI interviewer speaks English and Hindi.'}
        </span>
      </p>
      <Button
        variant="outline"
        size="xs"
        className="self-start focus-visible:border-foreground sm:self-auto"
        onClick={handleFix}
      >
        {changesInterview ? `Change the interview to ${INTERVIEW_LANGUAGES[fitting].name}` : `Change the page to ${interview}`}
      </Button>
    </div>
  )
}
