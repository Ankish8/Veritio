'use client'

import { Fragment, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  closestCenter,
  DndContext,
  getClientRect,
  getScrollableAncestors,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { DraftQuestion } from '@veritio/interview-engine'
import { QuestionCard, questionCardId } from './question-card'

interface QuestionListProps {
  studyId: string
  questions: DraftQuestion[]
  isOpen: (id: string) => boolean
  newId: string | null
  /** Shown in between, before the question at this position. */
  notice: { index: number; content: ReactNode } | null
  onOpenChange: (id: string, isOpen: boolean) => void
  onMove: (id: string, toIndex: number) => void
  onDuplicate: (id: string) => void
  onRemove: (id: string) => void
}

function cardTop(id: UniqueIdentifier): number {
  const card = document.getElementById(questionCardId(String(id)))
  return card ? getClientRect(card, { ignoreTransform: true }).top : 0
}

export function QuestionList({
  studyId,
  questions,
  isOpen,
  newId,
  notice,
  onOpenChange,
  onMove,
  onDuplicate,
  onRemove,
}: QuestionListProps) {
  const listRef = useRef<HTMLDivElement>(null)
  // Set while a card is on the move. All cards are closed then, because between tall ones it is hard to see where it goes.
  const [moving, setMoving] = useState<{ minHeight: number; paddingTop: number } | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const positionOf = (id: UniqueIdentifier) => questions.findIndex((question) => question.id === id)
  const nameOf = (id: UniqueIdentifier) => `Question ${positionOf(id) + 1}`

  /** Below the list, a card would make the page longer and longer while it scrolls. */
  const stayInList: Modifier = ({ transform, draggingNodeRect }) => {
    const list = listRef.current?.getBoundingClientRect()
    if (!list || !draggingNodeRect) return transform
    const highest = list.top - draggingNodeRect.top
    const lowest = list.bottom - draggingNodeRect.bottom
    return { ...transform, y: Math.min(Math.max(transform.y, highest), lowest) }
  }

  /** Closes the cards before anything is measured, and leaves the moved one where it is on the screen. */
  const handleDragStart = ({ active }: DragStartEvent) => {
    const minHeight = listRef.current?.offsetHeight ?? 0
    const top = cardTop(active.id)
    flushSync(() => setMoving({ minHeight, paddingTop: 0 }))
    flushSync(() => setMoving({ minHeight, paddingTop: Math.max(0, top - cardTop(active.id)) }))
  }

  /** The cards open again, and the moved one stays where it was dropped. */
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const top = over?.rect.top
    flushSync(() => {
      setMoving(null)
      if (over && active.id !== over.id) onMove(String(active.id), positionOf(over.id))
    })
    if (top !== undefined) getScrollableAncestors(listRef.current, 1)[0]?.scrollBy({ top: cardTop(active.id) - top })
  }

  return (
    <DndContext
      id="interview-questions"
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[stayInList]}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setMoving(null)}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
          onDragOver: ({ over }) => (over ? `Moved to position ${positionOf(over.id) + 1} of ${questions.length}.` : undefined),
          // The list is already in its new order here
          onDragEnd: ({ active }) => `Dropped at position ${positionOf(active.id) + 1} of ${questions.length}.`,
          onDragCancel: ({ active }) => `Cancelled. ${nameOf(active.id)} is back where it was.`,
        },
      }}
    >
      <SortableContext items={questions} strategy={verticalListSortingStrategy}>
        <div ref={listRef} role="list" aria-label="Interview questions" className="space-y-3" style={moving ?? undefined}>
          {questions.map((question, index) => (
            <Fragment key={question.id}>
              {notice?.index === index && <div role="listitem">{notice.content}</div>}
              <QuestionCard
                studyId={studyId}
                question={question}
                number={index + 1}
                isOpen={!moving && isOpen(question.id)}
                isNew={question.id === newId}
                onOpenChange={onOpenChange}
                onDuplicate={onDuplicate}
                onRemove={onRemove}
              />
            </Fragment>
          ))}
          {notice && notice.index >= questions.length && <div role="listitem">{notice.content}</div>}
        </div>
      </SortableContext>
    </DndContext>
  )
}
