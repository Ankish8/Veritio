'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { AdminPageHeader } from '@/components/admin/shared/admin-page-header'
import { AdminErrorState } from '@/components/admin/shared/admin-error-state'
import { CreateFlagDialog } from '@/components/admin/feature-flags/create-flag-dialog'
import { FlagAccessDialog } from '@/components/admin/feature-flags/flag-access-dialog'
import { FlagsTable } from '@/components/admin/feature-flags/flags-table'
import { opensToEveryone, type FeatureFlag } from '@/components/admin/feature-flags/flag-access'
import { useFeatureFlags, type FlagChange } from '@/components/admin/feature-flags/use-feature-flags'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/sonner'

export default function AdminFeatureFlagsPage() {
  const { flags, workspaceNames, error, isLoading, retry, saveFlag, deleteFlag } = useFeatureFlags()
  const [isCreating, setIsCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<FeatureFlag | null>(null)
  /** Opens a flag to everyone, so it waits for a second yes. */
  const [waiting, setWaiting] = useState<FlagChange | null>(null)
  const [saving, setSaving] = useState(false)
  const editing = flags.find(({ id }) => id === editingId)

  const save = async (change: FlagChange) => {
    setSaving(true)
    try {
      await saveFlag(change)
      // Only the dialogs send a scope. A switch that was still saving must not close one that was opened since.
      if (change.scope) {
        setIsCreating(false)
        setEditingId(null)
      }
      toast.success(change.scope ? `${change.name} saved` : `${change.name} is switched ${change.enabled ? 'on' : 'off'}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'This change could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const change = (next: FlagChange) => {
    const before = flags.find(({ id }) => id === next.id) ?? null
    if (opensToEveryone(before, next)) setWaiting(next)
    else void save(next)
  }

  const remove = async ({ id, name }: FeatureFlag) => {
    try {
      await deleteFlag(id)
      toast.success(`${name} deleted`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'This flag could not be deleted. Please try again.')
    }
  }

  if (error) {
    return (
      <div className="p-6">
        <AdminPageHeader title="Feature Flags" />
        <AdminErrorState message={error.message} onRetry={() => retry()} />
      </div>
    )
  }

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Feature Flags"
        description="Switch features on and off, for everyone or only for some"
        actions={
          <Button size="sm" onClick={() => setIsCreating(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Add Flag
          </Button>
        }
      />

      <FlagsTable
        flags={flags}
        workspaceNames={workspaceNames}
        isLoading={isLoading}
        onToggle={({ id, key, name, enabled }) => change({ id, key, name, enabled: !enabled })}
        onEditAccess={({ id }) => setEditingId(id)}
        onDelete={setDeleting}
      />

      {isCreating && (
        <CreateFlagDialog takenKeys={flags.map(({ key }) => key)} saving={saving} onSave={change} onClose={() => setIsCreating(false)} />
      )}
      {editing && (
        <FlagAccessDialog key={editing.id} flag={editing} workspaceNames={workspaceNames} saving={saving} onSave={change} onClose={() => setEditingId(null)} />
      )}

      {waiting && (
        <ConfirmDialog
          open
          onOpenChange={() => setWaiting(null)}
          title={`Open ${waiting.name} to everyone?`}
          description="Every account can use it right away. To let in only some, cancel and choose who can use it."
          confirmText="Open to everyone"
          size="lg"
          onConfirm={() => save(waiting)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          description="The feature is off for everyone from then on. You can't undo this."
          confirmText="Delete"
          variant="danger"
          onConfirm={() => remove(deleting)}
        />
      )}
    </div>
  )
}
