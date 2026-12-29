'use client'

import { useState, useRef, useCallback, useEffect, ReactNode } from 'react'
import { useFloatingActionBar } from '@/components/analysis/shared/floating-action-bar/FloatingActionBarContext'
import type { DialogHandlers } from '@/components/analysis/shared'

export interface UseParticipantDetailPanelOptions {
  /** Callback when panel is closed */
  onPanelClosed?: () => void
}

export interface PanelRenderState<T> {
  /** The current row data */
  row: T
  /** Dialog handlers for navigation, close, exclusion */
  handlers: DialogHandlers
}

export interface UseParticipantDetailPanelReturn<T> {
  renderDetailDialog: (row: T | null, index: number, handlers: DialogHandlers) => null
  setPanelContent: (content: ReactNode) => void
  panelState: PanelRenderState<T> | null
  closePanel: () => void
  isOpen: boolean
}

/** Manages participant detail panel state and lifecycle for FloatingActionBar integration. */
export function useParticipantDetailPanel<T>(
  options: UseParticipantDetailPanelOptions = {}
): UseParticipantDetailPanelReturn<T> {
  const { onPanelClosed } = options
  const { activePanel, openDynamicPanel, closePanel: closeFabPanel } = useFloatingActionBar()

  // Track the selected participant for panel updates
  const [panelState, setPanelState] = useState<PanelRenderState<T> | null>(null)

  // Ref to track if panel is being closed to prevent race conditions
  const isClosingRef = useRef(false)

  // Track previous row ID to detect actual changes (not just re-renders)
  const prevRowIdRef = useRef<string | null>(null)

  // The handlers in the panel are from when it was opened. By now other people may be excluded.
  const handlersRef = useRef<DialogHandlers | null>(null)

  // On a phone, tapping next to the sheet closes it without the list knowing.
  // The next tap on the same participant would then only deselect them.
  const wasOpenRef = useRef(false)
  useEffect(() => {
    if (wasOpenRef.current && activePanel === null) panelState?.handlers.onClose()
    wasOpenRef.current = activePanel === 'participant-detail'
  }, [activePanel, panelState])

  // Close handler - stable reference that coordinates all state
  const closePanel = useCallback(() => {
    if (isClosingRef.current) return // Prevent double-close
    isClosingRef.current = true

    // Close the floating panel first
    closeFabPanel()
    // Then clear local state
    setPanelState(null)
    // Notify consumer
    onPanelClosed?.()

    // Reset closing flag after a tick
    setTimeout(() => {
      isClosingRef.current = false
    }, 0)
  }, [closeFabPanel, onPanelClosed])

  // Set panel content - opens the FloatingActionBar panel with the given content
  const setPanelContent = useCallback((content: ReactNode) => {
    openDynamicPanel('participant-detail', {
      content,
      width: 'wide', // 480px
      hideHeader: true, // ParticipantDetailPanel has its own header
    })
  }, [openDynamicPanel])

  const renderDetailDialog = useCallback(
    (row: T | null, _index: number, handlers: DialogHandlers): null => {
      // Get a unique ID for the row (assumes row has participant.id or id)
      const getRowId = (r: T | null): string | null => {
        if (!r) return null
        // Try common patterns for getting participant ID
        const rowAny = r as Record<string, unknown>
        if (rowAny.participant && typeof rowAny.participant === 'object') {
          const participant = rowAny.participant as Record<string, unknown>
          if (typeof participant.id === 'string') return participant.id
        }
        if (typeof rowAny.id === 'string') return rowAny.id
        if (typeof rowAny.participant_id === 'string') return rowAny.participant_id
        return null
      }

      handlersRef.current = handlers
      const newRowId = getRowId(row)

      // The list lets go of the participant while the panel closes. Without this, the next tap on them would do nothing.
      if (isClosingRef.current && !row) prevRowIdRef.current = null

      // Only update state if the row actually changed
      if (newRowId !== prevRowIdRef.current && !isClosingRef.current) {
        prevRowIdRef.current = newRowId

        // Use microtask to batch with React's updates
        queueMicrotask(() => {
          if (row) {
            const onToggleExclude = handlers.onToggleExclude && ((participantId: string, exclude: boolean) => {
              handlersRef.current?.onToggleExclude?.(participantId, exclude)
              setPanelState((open) => open && { ...open, row: { ...open.row, isExcluded: exclude } })
            })
            setPanelState({ row, handlers: { ...handlers, onToggleExclude } })
          } else {
            // Row is null - close the panel entirely
            setPanelState(null)
            closeFabPanel()
          }
        })
      }

      // Return null - the panel is rendered by FloatingActionBarPanel
      return null
    },
    [closeFabPanel]
  )

  return {
    renderDetailDialog,
    setPanelContent,
    panelState,
    closePanel,
    isOpen: panelState !== null,
  }
}
