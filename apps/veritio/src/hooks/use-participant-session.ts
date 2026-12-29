'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { useProgressRestoration, type SavedProgress } from './use-progress-restoration'
import { getBrowserDataWithGeo, warmupGeoLookup } from '@/lib/browser-detection'

export type { SavedProgress }

export interface UseParticipantSessionOptions {
  studyCode: string
  resumeToken: string | null
  isPreviewMode: boolean
  studyLoaded: boolean
  urlTags: Record<string, string> | null
  identifierType?: string
  participantIdentifier?: string
  /** What they typed, or what is in the link. */
  password?: string
}

/**
 * Hook for managing participant session state including:
 * - Session creation and tracking
 * - Progress restoration from localStorage or URL resume token
 * - Preview mode handling
 */
export function useParticipantSession({
  studyCode,
  resumeToken,
  isPreviewMode,
  studyLoaded,
  urlTags,
  identifierType,
  participantIdentifier,
  password,
}: UseParticipantSessionOptions) {
  // Core session state
  const [participantId, setParticipantId] = useState<string | null>(null)
  const [sessionToken, setSessionToken] = useState<string | null>(null)
  const [sessionStarted, setSessionStarted] = useState(false)
  const [assignedVariantId, setAssignedVariantId] = useState<string | null>(null)
  // The HTTP status when the session could not be started, or 0 when no reply came
  const [startError, setStartError] = useState<number | null>(null)
  const isStarting = useRef(false)

  // Start geo lookup eagerly so it's ready by the time startSession is called
  // (user typically spends 3-10s reading welcome/instructions screens)
  useEffect(() => {
    if (!isPreviewMode) {
      warmupGeoLookup()
    }
  }, [isPreviewMode])

  // Use progress restoration hook
  const { restoredProgress, isCheckingProgress, isRestorationComplete } = useProgressRestoration({
    studyCode,
    resumeToken,
    isPreviewMode,
    studyLoaded,
  })

  // Initialize session from restored progress
  useEffect(() => {
    if (restoredProgress && !sessionStarted) {
      setParticipantId(restoredProgress.participantId)
      setSessionToken(restoredProgress.sessionToken)
      setAssignedVariantId(restoredProgress.assignedVariantId ?? null)
      setSessionStarted(true)
    }
  }, [restoredProgress, sessionStarted])

  // Preview mode setup
  useEffect(() => {
    if (studyLoaded && isPreviewMode && !sessionStarted) {
      setParticipantId('preview-participant')
      setSessionToken('preview-token')
      setSessionStarted(true)
    }
  }, [studyLoaded, isPreviewMode, sessionStarted])

  // Create participant session
  const startSession = useCallback(async () => {
    // With restored progress there is a session already. It only arrives one render after the step.
    // A new one while the saved one is still being checked would be a second participant.
    if (sessionStarted || restoredProgress || !isRestorationComplete || !studyLoaded) return

    if (isPreviewMode) {
      setParticipantId('preview-participant')
      setSessionToken('preview-token')
      setSessionStarted(true)
      return
    }

    // A second call while the first one is running would create a second participant
    if (isStarting.current) return
    isStarting.current = true
    setStartError(null)
    let status = 0

    try {
      // getBrowserDataWithGeo uses the cached geo promise started by warmupGeoLookup()
      // on mount — typically resolves instantly since the user spends time on welcome/instructions
      const browserData = await getBrowserDataWithGeo()

      const response = await fetch(`/api/participate/${studyCode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifierType: identifierType || 'anonymous',
          identifierValue: participantIdentifier,
          urlTags,
          browserData,
          password,
        }),
      })

      status = response.status
      if (!response.ok) {
        throw new Error('Failed to start session')
      }

      const responseData = await response.json()
      const { participantId: newParticipantId, sessionToken: newSessionToken, assignedVariantId: newVariantId } = responseData.data
      setParticipantId(newParticipantId)
      setSessionToken(newSessionToken)
      setAssignedVariantId(newVariantId || null)
      setSessionStarted(true)
    } catch {
      // Most study types continue without saving. An interview shows the error and offers another try.
      setStartError(status)
    } finally {
      isStarting.current = false
    }
  }, [studyCode, studyLoaded, sessionStarted, restoredProgress, isRestorationComplete, identifierType, participantIdentifier, password, isPreviewMode, urlTags])

  return {
    participantId,
    sessionToken,
    sessionStarted,
    startError,
    assignedVariantId,
    isCheckingProgress,
    isRestorationComplete,
    restoredProgress,
    startSession,
  }
}
