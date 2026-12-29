'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { accessBody, NOBODY, takeDraft } from './flag-access'
import { FlagAccessFields } from './flag-access-fields'
import type { FlagChange } from './use-feature-flags'

interface CreateFlagDialogProps {
  takenKeys: string[]
  saving: boolean
  onSave: (change: FlagChange) => void
  onClose: () => void
}

export function CreateFlagDialog({ takenKeys, saving, onSave, onClose }: CreateFlagDialogProps) {
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [enabled, setEnabled] = useState(false)
  const [access, setAccess] = useState(NOBODY)
  const isTaken = takenKeys.includes(key.trim())

  const save = () => {
    const next = takeDraft(access)
    setAccess(next)
    if (next.scope === 'user' && next.draft) return
    onSave({ key: key.trim(), name: name.trim(), description: description.trim() || null, enabled, ...accessBody(next) })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Feature Flag</DialogTitle>
        </DialogHeader>
        <div className="min-w-0 space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="flag-key">Key</Label>
            <Input id="flag-key" placeholder="e.g. enable_new_dashboard" value={key} onChange={(e) => setKey(e.target.value)} aria-invalid={isTaken} aria-describedby={isTaken ? 'flag-key-taken' : undefined} />
            {isTaken && <p id="flag-key-taken" role="alert" className="text-xs text-destructive">A flag with this key already exists.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="flag-name">Name</Label>
            <Input id="flag-name" placeholder="e.g. New Dashboard" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="flag-description">Description</Label>
            <Input id="flag-description" placeholder="Optional description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="flag-enabled">Enabled</Label>
            <Switch id="flag-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>
          <div className="space-y-3">
            <p className="text-sm font-medium leading-none">Who can use it</p>
            <FlagAccessFields access={access} onChange={setAccess} workspaceNames={{}} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving || isTaken || !key.trim() || !name.trim()}>{saving ? 'Creating...' : 'Create Flag'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
