'use client'

import { format } from 'date-fns'
import { Trash2, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { summarizeAccess, type FeatureFlag } from './flag-access'

interface FlagsTableProps {
  flags: FeatureFlag[]
  workspaceNames: Record<string, string>
  isLoading: boolean
  onToggle: (flag: FeatureFlag) => void
  onEditAccess: (flag: FeatureFlag) => void
  onDelete: (flag: FeatureFlag) => void
}

export function FlagsTable({ flags, workspaceNames, isLoading, onToggle, onEditAccess, onDelete }: FlagsTableProps) {
  return (
    <div className="rounded-xl bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Key</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="text-center">Enabled</TableHead>
              <TableHead>Who can use it</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead className="w-10"><span className="sr-only">Delete</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-10 mx-auto" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell />
                  </TableRow>
                ))
              : flags.map((flag) => (
                  <TableRow key={flag.id}>
                    <TableCell>
                      <code className="text-sm font-mono text-foreground">{flag.key}</code>
                    </TableCell>
                    <TableCell className="min-w-48 whitespace-normal">
                      <span className="font-medium">{flag.name}</span>
                      {flag.description && <p className="text-xs text-muted-foreground mt-0.5">{flag.description}</p>}
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch checked={flag.enabled} onCheckedChange={() => onToggle(flag)} aria-label={`${flag.name} enabled`} />
                    </TableCell>
                    <TableCell>
                      <AccessCell flag={flag} workspaceNames={workspaceNames} onEdit={() => onEditAccess(flag)} />
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {format(new Date(flag.updated_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(flag)}
                        aria-label={`Delete ${flag.name}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
          </TableBody>
        </Table>
      </div>

      {!isLoading && flags.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-sm text-muted-foreground">No feature flags configured</p>
        </div>
      )}
    </div>
  )
}

function AccessCell({ flag, workspaceNames, onEdit }: { flag: FeatureFlag; workspaceNames: Record<string, string>; onEdit: () => void }) {
  const { who, detail } = summarizeAccess(flag, workspaceNames)
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <Badge variant={who === 'Everyone' ? 'default' : who === 'Nobody' ? 'outline' : 'secondary'}>{who}</Badge>
        {detail && <p className="max-w-56 truncate text-xs text-muted-foreground" title={detail}>{detail}</p>}
      </div>
      <Button variant="ghost" size="xs" onClick={onEdit} aria-label={`Change who can use ${flag.name}`}>
        <Users />
        Change
      </Button>
    </div>
  )
}
