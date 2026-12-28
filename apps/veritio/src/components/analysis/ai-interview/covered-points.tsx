import { Check, ChevronDown, Minus } from 'lucide-react'
import type { InterviewQuestionResult } from '@/services/results/ai-interview'
import { langOf } from './lang-of'

/** What a good answer covers, and which of it came up. For the team only. */
export function CoveredPoints({ question: { covers, covered, outcome } }: { question: InterviewQuestionResult }) {
  if (covers.length === 0 || (outcome !== 'answered' && outcome !== 'partly')) return null
  return (
    <details className="group text-xs text-muted-foreground open:w-full">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded px-1 py-0.5 hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground [&::-webkit-details-marker]:hidden">
        {covered.length} of {covers.length} {covers.length === 1 ? 'point' : 'points'} covered
        <ChevronDown aria-hidden="true" className="size-3 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <ul role="list" className="mt-2 space-y-1 px-1">
        {covers.map((point, index) => (
          <li key={index} className="flex gap-2 wrap-anywhere">
            {covered.includes(index) ? <Check aria-label="Covered" className="mt-0.5 size-3 shrink-0" /> : <Minus aria-label="Not covered" className="mt-0.5 size-3 shrink-0" />}
            <span lang={langOf(point)}>{point}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}
