'use client'

import { useEffect, useCallback, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useStudyFlowPlayerStore } from '@/stores/study-flow-player'
import { useParticipantSession } from '@/hooks/use-participant-session'
import { useDuplicatePrevention } from '@/hooks/use-duplicate-prevention'
import {
  useParticipantStudy,
  type ParticipantStudyData,
  type PasswordRequiredResponse,
} from '@/hooks/use-participant-study'
import type { ResponsePreventionSettings } from '@/components/builders/shared/types'
import { clearSavedProgress } from '@/hooks/use-progress-restoration'

// Reserved URL parameters that should not be captured as url_tags
const RESERVED_PARAMS = ['preview', 'password', 'resume']

export interface UseStudyPlayerOptions {
  studyCode: string
  initialStudy: ParticipantStudyData | null
  initialPasswordRequired: PasswordRequiredResponse | null
  initialError: string | null
  isPreviewMode: boolean
}

export function useStudyPlayer({
  studyCode,
  initialStudy,
  initialPasswordRequired,
  initialError,
  isPreviewMode,
}: UseStudyPlayerOptions) {
  // Show skeleton until client has mounted and the store is initialized.
  const [hasMounted, setHasMounted] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasMounted(true)
  }, [])

  const searchParams = useSearchParams()
  const resumeToken = searchParams.get('resume')

  // Extract URL tags from search params (excluding reserved parameters)
  const urlTags = useMemo(() => {
    const tags: Record<string, string> = {}
    searchParams.forEach((value, key) => {
      if (!RESERVED_PARAMS.includes(key.toLowerCase())) {
        tags[key] = value
      }
    })
    return Object.keys(tags).length > 0 ? tags : null
  }, [searchParams])

  // Detect if participant entered via widget (eligible for incentives)
  const isWidgetParticipant = useMemo(() => {
    if (!urlTags) return false
    return urlTags['utm_source'] === 'widget' || !!urlTags['embed-code-id']
  }, [urlTags])

  // Password submission state
  const [submittedPassword, setSubmittedPassword] = useState<string | undefined>()

  // Skip SWR fetch when we have server data (study, password required, OR error)
  const shouldSkipFetch = !submittedPassword && (initialStudy !== null || initialPasswordRequired !== null || initialError !== null)

  const {
    study: swrStudy,
    passwordRequired: swrPasswordRequired,
    isLoading,
    error: swrError,
    isPasswordError,
  } = useParticipantStudy({
    studyCode,
    password: submittedPassword,
    isPreview: isPreviewMode,
    skip: shouldSkipFetch,
  })

  // Use server data initially, fall back to SWR data after password submission
  const study = submittedPassword ? swrStudy : initialStudy
  // After a wrong password it is still required, so people can try again
  const passwordRequired = submittedPassword && !isPasswordError ? swrPasswordRequired : initialPasswordRequired
  const error = submittedPassword ? swrError : initialError

  // Store access
  const {
    currentStep,
    setActivityComplete,
    nextStep,
    setSessionToken,
    setParticipantId,
    identifierType,
    participantIdentifier,
    participantDemographicData,
  } = useStudyFlowPlayerStore()

  // Rehydrate persisted store on mount (before user can interact).
  useEffect(() => {
    useStudyFlowPlayerStore.persist.rehydrate()
  }, [])

  // Session management hook
  const {
    participantId,
    sessionToken,
    sessionStarted,
    startError,
    assignedVariantId,
    isRestorationComplete,
    restoredProgress,
    startSession,
  } = useParticipantSession({
    studyCode,
    resumeToken,
    isPreviewMode,
    studyLoaded: !!study,
    urlTags,
    identifierType: identifierType ?? undefined,
    participantIdentifier: participantIdentifier ?? undefined,
    password: submittedPassword ?? searchParams.get('password') ?? undefined,
  })

  // Duplicate prevention hook - also provides fingerprint data for submission
  const { isBlocked, blockMessage, preventionData } = useDuplicatePrevention({
    studyCode,
    responsePreventionSettings: study?.response_prevention_settings as ResponsePreventionSettings | null,
    isPreviewMode,
    hasRestoredProgress: !!restoredProgress,
    studyLoaded: !!study,
  })

  // People count as soon as the activity is over. Whoever comes back still has something to answer or send.
  const isBack = restoredProgress !== null

  // Start session only when the participant reaches the actual study activity.
  useEffect(() => {
    const shouldStartSession =
      currentStep === 'activity' ||
      currentStep === 'survey'

    if (shouldStartSession && !sessionStarted) {
      startSession()
    }
  }, [currentStep, sessionStarted, startSession])

  // Without a session no answer can be saved, and only an interview tells people. A closed study and a wrong password stay as they are.
  // Every try waits twice as long as the one before, up to a minute, because the server may be busy.
  const studyType = study?.study_type
  const retries = useRef(0)
  useEffect(() => {
    if (startError === null || [401, 403].includes(startError) || studyType === 'ai_interview') return
    const timer = setTimeout(() => {
      retries.current += 1
      startSession()
    }, Math.min(5_000 * 2 ** retries.current, 60_000))
    return () => clearTimeout(timer)
  }, [startError, startSession, studyType])

  // Sync sessionToken and participantId to store for audio recording support
  useEffect(() => {
    if (sessionToken) {
      setSessionToken(sessionToken)
    }
  }, [sessionToken, setSessionToken])

  useEffect(() => {
    if (participantId) {
      setParticipantId(participantId)
    }
  }, [participantId, setParticipantId])

  // Handle flow completion
  const handleFlowComplete = useCallback(async (): Promise<boolean> => {
    const completeWithRetry = async (retriesLeft: number): Promise<boolean> => {
      if (study?.study_type !== 'survey' || isPreviewMode) {
        return true
      }

      if (!sessionToken) {
        // The last page saves again by itself as soon as the session is there
        void startSession()
        return false
      }

      const responses = useStudyFlowPlayerStore.getState().getResponsesForSubmission()

      try {
        const response = await fetch(`/api/participate/${studyCode}/complete/survey`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionToken,
            responses,
            demographicData: participantDemographicData,
            cookieId: preventionData.cookieId,
            fingerprintHash: preventionData.fingerprintHash,
            fingerprintConfidence: preventionData.fingerprintConfidence,
          }),
        })

        if (response.ok) return true

        if (response.status >= 500 && retriesLeft > 0) {
          await new Promise(resolve => setTimeout(resolve, 500))
          return completeWithRetry(retriesLeft - 1)
        }
        return false
      } catch {
        if (retriesLeft > 0) {
          await new Promise(resolve => setTimeout(resolve, 500))
          return completeWithRetry(retriesLeft - 1)
        }
        return false
      }
    }

    const completed = await completeWithRetry(5)

    if (completed) {
      // Clear saved progress to prevent thank_you flash on revisit
      clearSavedProgress(studyCode)
    }

    return completed
  }, [study?.study_type, sessionToken, startSession, studyCode, isPreviewMode, participantDemographicData, preventionData])

  const handleScreeningReject = useCallback(() => {}, [])

  const handleActivityComplete = useCallback(() => {
    setActivityComplete(true)
    nextStep()
  }, [setActivityComplete, nextStep])

  const handlePasswordSubmit = useCallback((password: string) => {
    setSubmittedPassword(password)
  }, [])

  return {
    hasMounted,
    study,
    passwordRequired,
    error,
    isLoading,
    isPasswordError,
    isBlocked: isBlocked && !isBack,
    blockMessage,
    preventionData,
    currentStep,
    participantId,
    sessionToken,
    startError,
    startSession,
    assignedVariantId,
    restoredProgress,
    isRestorationComplete,
    submittedPassword,
    isWidgetParticipant,
    participantDemographicData,
    handleFlowComplete,
    handleScreeningReject,
    handleActivityComplete,
    handlePasswordSubmit,
  }
}
