import { Image as ImageIcon, Link2 } from 'lucide-react'
import type { DraftQuestion, Probing } from '@veritio/interview-engine'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const UNUSUAL_FOLLOW_UPS: Partial<Record<Probing, string>> = { none: 'No follow-ups', deep: 'Deep follow-ups' }

/** What is different about a question, so a closed list still tells the story. */
export function QuestionBadges({ question, className }: { question: DraftQuestion; className?: string }) {
  const { probing, required, show } = question
  const ShowIcon = show?.kind === 'image' ? ImageIcon : Link2
  const words = [UNUSUAL_FOLLOW_UPS[probing] ?? [], required ? [] : 'Optional'].flat()

  return (
    <span className={cn('flex shrink-0 items-center gap-2', className)}>
      {show && (
        <span className="text-muted-foreground" title={show.kind === 'image' ? 'With an image' : 'With a link'}>
          <ShowIcon className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">{show.kind === 'image' ? 'With an image' : 'With a link'}</span>
        </span>
      )}
      {words.map((word) => (
        <Badge key={word} variant="outline" className="h-5 border-border/50 text-xs font-normal">
          {word}
        </Badge>
      ))}
    </span>
  )
}
