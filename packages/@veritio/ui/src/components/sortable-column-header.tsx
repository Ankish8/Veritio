'use client'

import { memo } from 'react'
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react'
import { cn } from '../utils/cn'
import { Button } from './button'
import type { SortDirection } from '../hooks/use-sorting'

export interface SortableColumnHeaderProps {
  children: React.ReactNode
  direction: SortDirection | null
  onClick: () => void
  className?: string
  align?: 'left' | 'center' | 'right'
  isActive?: boolean
}
export const SortableColumnHeader = memo(function SortableColumnHeader({
  children,
  direction,
  onClick,
  className,
  align = 'left',
  isActive,
}: SortableColumnHeaderProps) {
  const alignmentClasses = {
    left: 'justify-start',
    center: 'justify-center',
    right: 'justify-end',
  }

  const textAlignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      title={typeof children === 'string' ? children : undefined}
      // The max width (the column plus the -ml-3) and whitespace-normal let a label that is wider
      // than its column wrap onto a second line instead of overflowing into the next column.
      // h-auto/min-h-8 keeps the button from clipping that second line.
      className={cn(
        'hover:bg-muted/50 -ml-3 h-auto min-h-8 max-w-[calc(100%+0.75rem)] gap-1.5 whitespace-normal px-3 py-1 font-medium',
        alignmentClasses[align],
        isActive ?? direction ? 'text-foreground' : 'text-muted-foreground',
        className
      )}
    >
      <span className={cn('min-w-0', textAlignClasses[align])}>{children}</span>
      <SortIndicator direction={direction} />
    </Button>
  )
})

interface SortIndicatorProps {
  direction: SortDirection | null
  className?: string
}
export const SortIndicator = memo(function SortIndicator({
  direction,
  className,
}: SortIndicatorProps) {
  const iconClass = cn('size-3.5 transition-transform', className)

  if (direction === 'asc') {
    return <ArrowUp className={iconClass} />
  }

  if (direction === 'desc') {
    return <ArrowDown className={iconClass} />
  }

  return <ArrowUpDown className={cn(iconClass, 'opacity-50')} />
})
