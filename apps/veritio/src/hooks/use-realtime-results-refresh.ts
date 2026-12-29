'use client'

import { useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useSWRConfig } from 'swr'
import { excludedParticipantsKey } from './analysis/use-excluded-participants'

/** Loading again would cancel a click on a link that is still opening its page. */
const QUIET_MS = 10_000

/**
 * Polls for participant changes on a study and loads the page again in place
 * to re-run server components with fresh data.
 *
 * Why polling instead of Supabase Realtime postgres_changes?
 * The app uses Better Auth (not Supabase Auth), so the browser Supabase
 * client only has an anon-key JWT. The `participants` table RLS checks
 * org membership via `request.jwt.claims ->> 'sub'`, which fails for
 * the anon key → postgres_changes events are silently dropped.
 *
 * Participant completions come from a separate page (/s/[studyCode]),
 * so broadcast channels (used for dashboard sync) won't work here.
 *
 * Uses startTransition to prevent Suspense boundaries from showing
 * loading fallbacks during background refreshes (avoids visible blink).
 */
export function useRealtimeResultsRefresh(studyId: string, enabled = true, everyMs = 10000) {
  const router = useRouter()
  const { mutate } = useSWRConfig()
  const [, startTransition] = useTransition()

  useEffect(() => {
    if (!studyId || !enabled) return
    const leaving = new AbortController()
    let loadedAt = Date.now()
    let usedAt = 0

    async function refresh() {
      const now = Date.now()
      // While nobody is looking, it waits until they come back.
      if (document.visibilityState === 'hidden' || now - loadedAt < everyMs || now - usedAt < QUIET_MS) return
      loadedAt = now
      // Without a connection or a server, loading would put an error page in place of the results.
      const isUp = await fetch('/health/ready', { cache: 'no-store', signal: leaving.signal }).then(
        ({ status }) => status < 500,
        () => false
      )
      if (!isUp || usedAt >= now) return
      // Once the address was changed with history.replaceState, router.refresh() loads twice and scrolls to the top.
      startTransition(() => router.replace(window.location.href, { scroll: false }))
      // The browser has its own list of who is excluded, and a teammate may have changed it.
      void mutate(excludedParticipantsKey(studyId))
    }
    function noteUse() {
      usedAt = Date.now()
    }

    const interval = setInterval(refresh, 1000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pointerdown', noteUse, true)
    window.addEventListener('keydown', noteUse, true)
    return () => {
      leaving.abort()
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pointerdown', noteUse, true)
      window.removeEventListener('keydown', noteUse, true)
    }
  }, [studyId, enabled, everyMs, router, mutate, startTransition])
}
