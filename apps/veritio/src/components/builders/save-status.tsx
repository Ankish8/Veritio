'use client'

import { memo } from 'react'
import { Cloud, CloudOff, Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePlatform } from '@veritio/ui'
import type { SaveStatus } from '@/stores/study-builder'

interface SaveStatusIndicatorProps {
  status: SaveStatus
  className?: string
}

export function SaveStatusIndicator({ status, className }: SaveStatusIndicatorProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 text-xs transition-opacity duration-300',
        status === 'idle' && 'opacity-0',
        status !== 'idle' && 'opacity-100',
        className
      )}
    >
      {status === 'saving' && (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Saving...</span>
        </>
      )}
      {status === 'saved' && (
        <>
          <Check className="h-3.5 w-3.5 text-green-600" />
          <span className="text-green-600">Saved</span>
        </>
      )}
      {status === 'error' && (
        <>
          <CloudOff className="h-3.5 w-3.5 text-destructive" />
          <span className="text-destructive">Save failed</span>
        </>
      )}
    </div>
  )
}

interface AutoSaveStatusProps {
  isDirty: boolean
  status: SaveStatus
  lastSavedAt: number | null
  /** Hide indicator when idle and not dirty (show only during transitions/errors) */
  hideWhenIdle?: boolean
  className?: string
  onSaveNow?: () => void
}

export const AutoSaveStatus = memo(function AutoSaveStatus({ isDirty, status, lastSavedAt, hideWhenIdle = true, className, onSaveNow }: AutoSaveStatusProps) {
  const { modifierSymbol } = usePlatform()
  const saveShortcut = `${modifierSymbol}+S`

  const getRelativeTime = (timestamp: number) => {
    // eslint-disable-next-line react-hooks/purity
    const seconds = Math.floor((Date.now() - timestamp) / 1000)
    if (seconds < 60) return 'just now'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    return `${hours}h ago`
  }

  // All states are always rendered and hidden via CSS to avoid mount churn in the
  // builder header while save state changes rapidly. On phones the usual ones are
  // only an icon with a fixed place: with words, the header would get a second row
  // and the page would jump with every burst of typing.
  const showSaving = status === 'saving'
  const showSaved = status === 'saved'
  const showError = status === 'error'
  const showDirty = status === 'idle' && isDirty
  const showLastSaved = status === 'idle' && !isDirty && !!lastSavedAt && !hideWhenIdle

  return (
    <div className={cn('flex items-center gap-2 max-sm:min-w-3.5', className)}>
      <div className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', !showSaving && 'hidden')}>
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span className="max-sm:sr-only">Saving...</span>
      </div>

      <div className={cn('flex items-center gap-1.5 text-xs text-green-600', !showSaved && 'hidden')}>
        <Cloud className="h-3.5 w-3.5" />
        <span className="max-sm:sr-only">Saved</span>
      </div>

      <div className={cn('flex items-center gap-1.5 text-xs text-destructive', !showError && 'hidden')}>
        <CloudOff className="h-3.5 w-3.5" />
        <span>Save failed</span>
      </div>

      <button
        type="button"
        onClick={onSaveNow}
        disabled={!onSaveNow}
        title={onSaveNow ? `Click to save (${saveShortcut})` : 'Unsaved changes'}
        aria-label={onSaveNow ? `Save changes (${saveShortcut})` : 'Unsaved changes'}
        className={cn(
          'flex items-center gap-1.5 text-xs text-amber-600 hover:text-amber-700 cursor-pointer transition-colors group disabled:cursor-default',
          !showDirty && 'hidden'
        )}
      >
        <div className="h-1.5 w-1.5 rounded-full bg-amber-500 group-hover:bg-amber-600" />
        <span className="whitespace-nowrap group-hover:underline group-disabled:no-underline max-sm:sr-only">Unsaved changes</span>
      </button>

      <div className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', !showLastSaved && 'hidden')}>
        <Cloud className="h-3.5 w-3.5 shrink-0" />
        <span className="whitespace-nowrap">Saved {lastSavedAt ? getRelativeTime(lastSavedAt) : ''}</span>
      </div>
    </div>
  )
})
