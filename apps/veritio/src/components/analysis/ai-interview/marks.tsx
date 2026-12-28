import type { Outcome } from '@veritio/interview-engine'
import { CheckCircle, Clock, HeartHandshake, LogOut } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { outcomeWording, statusLabel } from '@/lib/ai-interview/outcomes'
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
  const Icon = status === 'completed' ? CheckCircle : status === 'abandoned' ? LogOut : Clock
  return (
    <Badge variant="outline" className={status === 'completed' ? 'border-transparent bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200' : undefined}>
      <Icon aria-hidden="true" />
      {statusLabel(status)}
    </Badge>
  )
}

/** Only for interviews that don't count. The others need no mark. */
export function UnfinishedBadge({ status }: { status: string | null | undefined }) {
  if (status === 'completed') return null
  return <Badge variant="outline" className="text-muted-foreground">{statusLabel(status)}</Badge>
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
