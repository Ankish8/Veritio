'use client'

import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { createInterviewStore, type InterviewState, type InterviewStore } from './interview-store'
import type { KeptText } from './kept-text'
import type { InterviewRequests } from './requests'

/** All interviews since the page was loaded. Whoever goes back to one finds it as they left it. */
const interviews = new Map<string, InterviewStore>()

/** Starts the interview or carries on with it, and keeps it going. */
export function useInterview(id: string, connect: () => InterviewRequests, kept: KeptText): InterviewState {
  const [store] = useState(() => {
    const interview = interviews.get(id) ?? createInterviewStore(connect(), kept)
    interviews.set(id, interview)
    return interview
  })

  useEffect(() => {
    void store.getState().open()
  }, [store])

  useEffect(() => {
    const carryOn = () => {
      if (store.getState().problem) void store.getState().tryAgain()
    }
    window.addEventListener('online', carryOn)
    return () => window.removeEventListener('online', carryOn)
  }, [store])

  return useStore(store)
}
