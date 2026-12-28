import { AlertCircle, Lightbulb } from 'lucide-react'
import type { GuideProblem } from '@veritio/interview-engine'
import { cn } from '@/lib/utils'

export function ProblemLines({ problems }: { problems: GuideProblem[] }) {
  return problems.map(({ code, level, message }) => {
    const Icon = level === 'error' ? AlertCircle : Lightbulb
    return (
      <span
        key={code}
        className={cn(
          'flex items-start gap-1.5',
          level === 'error' ? 'text-destructive' : 'text-amber-700 dark:text-amber-400'
        )}
      >
        <Icon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
        {message}
      </span>
    )
  })
}
