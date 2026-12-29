'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { DraftQuestion, QuestionBrief } from '@veritio/interview-engine'
import { getAuthFetchInstance } from '@/lib/swr'
import { suggestionFailure } from './suggestion-failure'

export type Suggestions =
  | { status: 'waiting' }
  | { status: 'ready'; questions: DraftQuestion[] }
  | { status: 'failed'; message: string }

export function useQuestionSuggestions(studyId: string) {
  const [isOpen, setIsOpen] = useState(false)
  const [suggestions, setSuggestions] = useState<Suggestions>({ status: 'waiting' })
  const running = useRef<AbortController | null>(null)

  useEffect(() => () => running.current?.abort(), [])

  const request = useCallback(
    async ({ goal, language, minutes }: QuestionBrief) => {
      running.current?.abort()
      const controller = new AbortController()
      running.current = controller
      setSuggestions({ status: 'waiting' })
      setIsOpen(true)
      const result = await askForQuestions(studyId, { goal: goal.trim(), language, minutes }, controller.signal)
      if (!controller.signal.aborted) setSuggestions(result)
    },
    [studyId]
  )

  const close = useCallback(() => {
    running.current?.abort()
    setIsOpen(false)
  }, [])

  return { isOpen, suggestions, request, close }
}

async function askForQuestions(studyId: string, brief: QuestionBrief, signal: AbortSignal): Promise<Suggestions> {
  try {
    const response = await getAuthFetchInstance()(`/api/studies/${studyId}/interview-guide/draft`, {
      method: 'POST',
      body: JSON.stringify(brief),
      signal,
    })
    const body = await response.json().catch(() => ({}))
    return response.ok
      ? { status: 'ready', questions: body.data.questions }
      : { status: 'failed', message: suggestionFailure(body) }
  } catch {
    return { status: 'failed', message: suggestionFailure(null) }
  }
}
