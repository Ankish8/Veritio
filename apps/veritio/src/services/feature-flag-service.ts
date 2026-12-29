import { getMotiaSupabaseClient } from '../lib/supabase/motia-client'

interface FlagLogger {
  error: (msg: string, meta?: Record<string, unknown>) => void
}

const FLAG_CACHE_TTL_MS = 60_000 // 60 seconds
const flagCache = new Map<string, { flag: FeatureFlag | null; expiresAt: number }>()

/** `user` takes user ids or email addresses in `scope_ids`, `organization` takes organization ids. */
export const FEATURE_FLAG_SCOPES = ['global', 'user', 'organization'] as const

export interface FeatureFlag {
  id: string
  key: string
  name: string
  description: string | null
  enabled: boolean
  scope: string
  scope_ids: string[] | null
  created_by: string | null
  created_at: string
  updated_at: string
}

/** Null when there is no such flag. Fails when the database does not answer: that says nothing about the flag. */
async function getFeatureFlag(key: string): Promise<FeatureFlag | null> {
  const { data, error } = await (getMotiaSupabaseClient() as any).from('feature_flags').select('*').eq('key', key).maybeSingle()
  if (error) throw new Error(`Could not load the feature flag: ${error.message}`)
  return data
}

/** Uses an in-memory TTL cache (60s) to avoid hitting the database on every check. */
async function getCachedFlag(key: string, logger?: FlagLogger): Promise<FeatureFlag | null> {
  const cached = flagCache.get(key)
  if (cached && Date.now() < cached.expiresAt) return cached.flag

  try {
    const flag = await getFeatureFlag(key)
    flagCache.set(key, { flag, expiresAt: Date.now() + FLAG_CACHE_TTL_MS })
    return flag
  } catch (error) {
    // What we knew last is a better guess than "off".
    if (!cached) throw error
    logger?.error('Failed to get feature flag', { key, error: (error as Error).message })
    return cached.flag
  }
}

/** One wrong entry would make the database refuse the whole list. */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** So a change made in the admin panel counts right away on this server. */
export function forgetCachedFlags(): void {
  flagCache.clear()
}

/** Is it on for this person? Either for everyone, or because they or their organization are on the list. */
export async function isFeatureEnabledFor(key: string, userId: string, logger?: FlagLogger): Promise<boolean> {
  const flag = await getCachedFlag(key, logger)
  if (!flag?.enabled) return false
  if (!flag.scope || flag.scope === 'global') return true

  const allowed = (flag.scope_ids ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean)
  if (allowed.length === 0) return false
  const supabase = getMotiaSupabaseClient() as any

  if (flag.scope === 'user') {
    if (allowed.includes(userId.toLowerCase())) return true
    const { data, error } = await supabase.from('user').select('email').eq('id', userId).maybeSingle()
    if (error) throw new Error(`Could not load the account: ${error.message}`)
    return typeof data?.email === 'string' && allowed.includes(data.email.toLowerCase())
  }

  if (flag.scope === 'organization') {
    const { data, error } = await supabase
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', userId)
      .not('joined_at', 'is', null)
      .in('organization_id', allowed.filter((id) => UUID.test(id)))
      .limit(1)
    if (error) throw new Error(`Could not load the workspaces: ${error.message}`)
    return (data?.length ?? 0) > 0
  }

  return false
}
