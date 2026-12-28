'use client'

import { useCurrentOrganization } from '@/hooks/use-organizations'
import { useRealtimeDashboard } from '@/hooks/use-realtime-dashboard'

/** Wires Supabase Realtime → SWR cache invalidation for the entire dashboard. */
export function RealtimeDashboardBridge() {
  // This hook also chooses the organization. The sidebar does too, but on a phone it isn't there until people open it.
  const { currentOrg } = useCurrentOrganization()
  useRealtimeDashboard(currentOrg?.id ?? null)
  return null
}
