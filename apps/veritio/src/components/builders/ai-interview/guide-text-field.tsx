'use client'

import type { ReactNode, Ref } from 'react'
import type { GuideProblem } from '@veritio/interview-engine'
import { AiRefineButton } from '@/components/ai-refine'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { writtenIn } from './guide-language'
import { ProblemLines } from './problem-lines'
import { useShownProblems } from './use-shown-problems'
import { useSteadyCursor } from './use-steady-cursor'

interface GuideTextFieldProps {
  id: string
  label: ReactNode
  value: string
  onChange: (value: string) => void
  maxLength: number
  /** Below the field. A problem takes its place. */
  hint: string
  placeholder: string
  problems?: GuideProblem[]
  /** Shows what is wrong right away, because people came here to fix it. */
  isRevealed?: boolean
  /** What the text is for, so AI can improve it. */
  refineContext?: string
  rows?: number
  required?: boolean
  autoFocus?: boolean
  disabled?: boolean
  ref?: Ref<HTMLTextAreaElement>
}

const NO_PROBLEMS: GuideProblem[] = []

export function GuideTextField({
  id,
  label,
  value,
  onChange,
  maxLength,
  hint,
  placeholder,
  problems,
  isRevealed,
  refineContext,
  rows,
  required,
  autoFocus,
  disabled,
  ref,
}: GuideTextFieldProps) {
  const { shown, onBlur } = useShownProblems(problems ?? NO_PROBLEMS, { isFilled: value.trim() !== '', isRevealed })
  const isNearLimit = value.length > maxLength * 0.8
  const rememberCursor = useSteadyCursor(value)

  return (
    <div className="space-y-2">
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <Label htmlFor={id}>{label}</Label>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {refineContext && !disabled && (
            <AiRefineButton
              value={value}
              onApply={(text) => onChange(text.slice(0, maxLength))}
              context={refineContext}
            />
          )}
          <span
            className={cn(
              'text-xs tabular-nums',
              isNearLimit ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'
            )}
          >
            {value.length}/{maxLength}
          </span>
        </div>
      </div>
      <Textarea
        ref={ref}
        id={id}
        value={value}
        onChange={(event) => {
          rememberCursor(event.currentTarget)
          onChange(event.target.value)
        }}
        onSelect={(event) => rememberCursor(event.currentTarget)}
        onBlur={onBlur}
        lang={writtenIn(value)}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={rows ?? 2}
        required={required}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={shown.some(({ level }) => level === 'error')}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} role="status" className="min-h-4 text-xs text-muted-foreground">
        {shown.length > 0 ? <ProblemLines problems={shown} /> : hint}
      </p>
    </div>
  )
}
