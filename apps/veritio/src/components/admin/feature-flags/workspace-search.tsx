'use client'

import { useRef, useState } from 'react'
import useSWR from 'swr'
import { Plus } from 'lucide-react'
import { SearchInput } from '@/components/ui/search-input'
import { useDebounce } from '@/hooks/use-debounce'

export interface Workspace {
  id: string
  name: string
  owner: { name: string | null; email: string } | null
}

interface WorkspaceSearchProps {
  chosen: string[]
  onChoose: (workspace: Workspace) => void
}

export function WorkspaceSearch({ chosen, onChoose }: WorkspaceSearchProps) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const search = useDebounce(text.trim(), 250)
  const { data, error, isLoading } = useSWR<{ organizations: Workspace[] }>(
    search ? `/api/admin/organizations?limit=6&search=${encodeURIComponent(search)}` : null
  )
  const found = data?.organizations.filter(({ id }) => !chosen.includes(id)) ?? []

  /** The button that was pressed leaves the list, and the focus would go with it. */
  const choose = (workspace: Workspace) => {
    onChoose(workspace)
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-2">
      <SearchInput
        ref={inputRef}
        placeholder="Find a workspace by name"
        aria-label="Find a workspace by name"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {search && (
        <div aria-live="polite" className="text-sm text-muted-foreground">
          {isLoading && 'Searching'}
          {error && 'The workspaces could not be loaded. Please try again.'}
          {data && found.length === 0 && 'No other workspace has this name.'}
        </div>
      )}
      {found.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {found.map((workspace) => (
            <li key={workspace.id}>
              <button
                type="button"
                onClick={() => choose(workspace)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{workspace.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{workspace.owner?.email ?? 'No owner'}</span>
                </span>
                <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="sr-only">Add</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
