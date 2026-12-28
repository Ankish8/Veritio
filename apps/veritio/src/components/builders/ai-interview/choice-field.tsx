'use client'

import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { SegmentedControl } from '@/components/ui/segmented-control'

interface ChoiceFieldProps<T extends string> {
  label: string
  choices: readonly { value: T; label: string; hint: string }[]
  value: T
  onChange: (value: T) => void
}

export function ChoiceField<T extends string>({ label, choices, value, onChange }: ChoiceFieldProps<T>) {
  const id = useId()

  return (
    <div className="space-y-2">
      <Label id={id}>{label}</Label>
      <SegmentedControl
        options={choices}
        value={value}
        onValueChange={(next) => onChange(next as T)}
        aria-labelledby={id}
        aria-describedby={`${id}-hint`}
        className="flex"
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {choices.find((choice) => choice.value === value)?.hint}
      </p>
    </div>
  )
}
