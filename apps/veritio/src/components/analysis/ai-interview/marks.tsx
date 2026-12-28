import type { Outcome } from '@veritio/interview-engine'
import { CheckCircle, Clock, HeartHandshake, Info, LogOut } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { outcomeWording, OVER_LIMIT, OVER_LIMIT_EXPLAINED, statusLabel } from '@/lib/ai-interview/outcomes'
import { cn } from '@/lib/utils'

/** Calm on purpose: it asks someone to look, and it may turn out to be nothing. */
export function NeedsHelpBadge({ className }: { className?: string }) {
  return (
    <Badge className={cn('bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200', className)}>
      <HeartHandshake aria-hidden="true" />
      May need help
    </Badge>
  )
}

export function StatusBadge({ status }: { status: string | null }) {
  const Icon = status === 'completed' || status === OVER_LIMIT ? CheckCircle : status === 'abandoned' ? LogOut : Clock
  return (
    <Badge variant="outline" className={status === 'completed' ? 'border-transparent bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200' : undefined}>
      <Icon aria-hidden="true" />
      {statusLabel(status)}
    </Badge>
  )
}

/** Only for interviews that don't count. The others need no mark. */
export function NotCountedBadge({ status }: { status: string | null | undefined }) {
  if (status === 'completed') return null
  return <Badge variant="outline" className="text-muted-foreground">{statusLabel(status)}</Badge>
}

/** Why someone who finished is missing from the numbers. */
export function OverLimitNote({ status }: { status: string | null }) {
  if (status !== OVER_LIMIT) return null
  return (
    <p className="flex gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      {OVER_LIMIT_EXPLAINED}
    </p>
  )
}

export function OutcomeBadge({ outcome, wasAsked }: { outcome: Outcome | null; wasAsked: boolean }) {
  if (outcome === 'sensitive') return <NeedsHelpBadge />
  const { label, explains } = outcomeWording(outcome, wasAsked)
  return (
    <Badge variant="outline" title={explains} className={cn('font-normal', outcome !== 'answered' && 'text-muted-foreground')}>
      {label}
    </Badge>
  )
}
