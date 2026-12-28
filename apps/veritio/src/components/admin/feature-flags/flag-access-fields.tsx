'use client'

import { useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { takeDraft, type FlagAccess, type FlagScope } from './flag-access'
import { WorkspaceSearch } from './workspace-search'

const OPTIONS: Array<{ scope: FlagScope; label: string; hint: string }> = [
  { scope: 'global', label: 'Everyone', hint: 'Every account can use it.' },
  { scope: 'user', label: 'Only these people', hint: 'In all of their workspaces.' },
  { scope: 'organization', label: 'Only these workspaces', hint: 'Everyone who is a member of one of them.' },
]

interface FlagAccessFieldsProps {
  access: FlagAccess
  onChange: (access: FlagAccess) => void
  workspaceNames: Record<string, string>
}

export function FlagAccessFields({ access, onChange, workspaceNames }: FlagAccessFieldsProps) {
  const id = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const [names, setNames] = useState(workspaceNames)

  const remove = (list: 'user' | 'organization', removed: string) => {
    onChange({ ...access, [list]: access[list].filter((entry) => entry !== removed) })
    listRef.current?.focus()
  }

  return (
    <div className="min-w-0 space-y-4">
      <RadioGroup
        aria-label="Who can use it"
        value={access.scope}
        onValueChange={(scope) => onChange({ ...access, scope: scope as FlagScope })}
        className="gap-3"
      >
        {OPTIONS.map(({ scope, label, hint }) => (
          <div key={scope} className="flex items-start gap-3">
            <RadioGroupItem value={scope} id={`${id}-${scope}`} aria-describedby={`${id}-${scope}-hint`} className="mt-0.5" />
            <div className="space-y-1">
              <Label htmlFor={`${id}-${scope}`} className="cursor-pointer">{label}</Label>
              <p id={`${id}-${scope}-hint`} className="text-xs text-muted-foreground">{hint}</p>
            </div>
          </div>
        ))}
      </RadioGroup>

      {access.scope !== 'global' && (
        <div
          ref={listRef}
          role="group"
          aria-label={access.scope === 'user' ? 'People on the list' : 'Workspaces on the list'}
          tabIndex={-1}
          className="space-y-3 border-t pt-4 outline-none"
        >
          <AccessList
            entries={access[access.scope]}
            nameOf={(entry) => names[entry] ?? entry}
            onRemove={(entry) => remove(access.scope as 'user' | 'organization', entry)}
          />
          {access.scope === 'user' ? (
            <PeopleField access={access} onChange={onChange} />
          ) : (
            <WorkspaceSearch
              chosen={access.organization}
              onChoose={({ id: chosen, name }) => {
                setNames({ ...names, [chosen]: name })
                onChange({ ...access, organization: [...access.organization, chosen] })
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}

function AccessList({ entries, nameOf, onRemove }: { entries: string[]; nameOf: (entry: string) => string; onRemove: (entry: string) => void }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">The list is empty, so nobody can use it yet.</p>
  }
  return (
    <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border">
      {entries.map((entry) => (
        <li key={entry} className="flex items-center gap-2 py-1 pl-3 pr-1">
          <span className="min-w-0 flex-1 truncate text-sm" title={entry}>{nameOf(entry)}</span>
          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${nameOf(entry)}`} onClick={() => onRemove(entry)}>
            <X />
          </Button>
        </li>
      ))}
    </ul>
  )
}

function PeopleField({ access, onChange }: Pick<FlagAccessFieldsProps, 'access' | 'onChange'>) {
  const id = useId()
  const [unclear, setUnclear] = useState(false)

  const add = () => {
    const next = takeDraft(access)
    setUnclear(next.draft !== '')
    onChange(next)
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Add people</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={access.draft}
          placeholder="Email address or user ID"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={unclear}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            setUnclear(false)
            onChange({ ...access, draft: event.target.value })
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            add()
          }}
          onBlur={add}
        />
        <Button type="button" variant="outline" onClick={add}>Add</Button>
      </div>
      <p id={`${id}-hint`} role={unclear ? 'alert' : undefined} className={unclear ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
        {unclear ? 'This is not an email address or a user ID.' : 'You can paste several at once. Someone without an account gets access when they sign up.'}
      </p>
    </div>
  )
}
