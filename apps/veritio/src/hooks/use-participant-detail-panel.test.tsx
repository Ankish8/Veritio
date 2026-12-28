import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/analysis/shared/floating-action-bar/FloatingActionBarContext', () => {
  const bar = { activePanel: 'participant-detail', openDynamicPanel: () => {}, closePanel: () => {} }
  return { useFloatingActionBar: () => bar }
})

import { renderHook } from '@/test/render-hook'
import { useParticipantDetailPanel } from './use-participant-detail-panel'

describe('excluding someone from the open panel', () => {
  it('shows it right away and can be taken back', async () => {
    const { result, unmount } = renderHook(() => useParticipantDetailPanel<{ id: string; isExcluded: boolean }>())
    const list = (onToggleExclude: (id: string, exclude: boolean) => void) =>
      act(async () => { result.current.renderDetailDialog({ id: 'p1', isExcluded: false }, 0, { onClose: () => {}, onNavigate: () => {}, canNavigatePrev: false, canNavigateNext: false, onToggleExclude }) })
    const [first, second] = [vi.fn(), vi.fn()]

    await list(first)
    act(() => result.current.panelState?.handlers.onToggleExclude?.('p1', true))
    expect(first).toHaveBeenCalledWith('p1', true)
    expect(result.current.panelState?.row.isExcluded).toBe(true)

    // The list was drawn again, with a handler that knows who is excluded by now
    await list(second)
    act(() => result.current.panelState?.handlers.onToggleExclude?.('p1', false))
    expect(second).toHaveBeenCalledWith('p1', false)
    expect(result.current.panelState?.row.isExcluded).toBe(false)
    unmount()
  })
})

describe('closing the panel', () => {
  it('can open the same participant again', async () => {
    const { result, unmount } = renderHook(() => useParticipantDetailPanel<{ id: string }>())
    const list = (row: { id: string } | null) => result.current.renderDetailDialog(row, 0, { onClose: () => {}, onNavigate: () => {}, canNavigatePrev: false, canNavigateNext: false })

    await act(async () => { list({ id: 'p1' }) })
    // The list lets go of the participant in the same moment, and on a phone nothing draws it again afterwards
    await act(async () => {
      result.current.closePanel()
      list(null)
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
    expect(result.current.panelState).toBeNull()

    await act(async () => { list({ id: 'p1' }) })
    expect(result.current.panelState?.row.id).toBe('p1')
    unmount()
  })
})
