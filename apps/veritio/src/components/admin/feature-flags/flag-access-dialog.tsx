'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { accessBody, readAccess, takeDraft, type FeatureFlag } from './flag-access'
import { FlagAccessFields } from './flag-access-fields'
import type { FlagChange } from './use-feature-flags'

interface FlagAccessDialogProps {
  flag: FeatureFlag
  workspaceNames: Record<string, string>
  saving: boolean
  onSave: (change: FlagChange) => void
  onClose: () => void
}

export function FlagAccessDialog({ flag, workspaceNames, saving, onSave, onClose }: FlagAccessDialogProps) {
  const [access, setAccess] = useState(() => readAccess(flag))

  const save = () => {
    const next = takeDraft(access)
    setAccess(next)
    if (next.scope === 'user' && next.draft) return
    onSave({ id: flag.id, key: flag.key, name: flag.name, enabled: flag.enabled, ...accessBody(next) })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Who can use {flag.name}</DialogTitle>
          <DialogDescription>
            {flag.enabled ? 'It is switched on. Changes count right away.' : 'It is switched off. This counts when you switch it on.'}
          </DialogDescription>
        </DialogHeader>
        <FlagAccessFields access={access} onChange={setAccess} workspaceNames={workspaceNames} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
