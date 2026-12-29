'use client'

import { useCallback, useState } from 'react'
import type { DraftQuestion } from '@veritio/interview-engine'
import { toast } from '@/components/ui/sonner'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { useAiInterviewActions, useAiInterviewBuilderStore } from '@/stores/study-builder'
import { isBlank } from './question-text'

interface Undo {
  key: string
  /** Where the notice goes in the list. */
  index: number
  message: string
  run: () => void
}

const questionsNow = () => useAiInterviewBuilderStore.getState().guide.questions

/** Which questions are open, which one is new, and how to get back what was just removed. */
export function useQuestionEditing() {
  const { addQuestion, duplicateQuestion, moveQuestion, removeQuestion, restoreQuestion, replaceQuestions } =
    useAiInterviewActions()
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set())
  const [newId, setNewId] = useState<string | null>(null)
  const [undo, setUndo] = useState<Undo | null>(null)

  const setOpen = useCallback((id: string, isOpen: boolean) => {
    if (!isOpen) setNewId(null)
    setOpenIds((current) => {
      if (current.has(id) === isOpen) return current
      const next = new Set(current)
      if (isOpen) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])

  /** Closes the others, so what is already there stays readable while people write on. */
  const add = useCallback(() => {
    const id = addQuestion()
    if (!id) return
    setUndo(null)
    setNewId(id)
    setOpenIds(new Set([id]))
  }, [addQuestion])

  const duplicate = useCallback(
    (id: string) => {
      const copyId = duplicateQuestion(id)
      if (!copyId) {
        toast.info(`A guide has room for ${GUIDE_LIMITS.questions} questions.`)
        return
      }
      setUndo(null)
      setNewId(copyId)
      setOpen(copyId, true)
    },
    [duplicateQuestion, setOpen]
  )

  const move = useCallback(
    (id: string, toIndex: number) => {
      setUndo(null)
      moveQuestion(id, toIndex)
    },
    [moveQuestion]
  )

  const remove = useCallback(
    (id: string) => {
      const index = questionsNow().findIndex((question) => question.id === id)
      const question = questionsNow()[index]
      if (!question) return
      removeQuestion(id)
      setUndo({
        key: id,
        index,
        message: `Question ${index + 1} was removed.`,
        run: () => {
          restoreQuestion(question, index)
          setNewId(id)
          setOpen(id, true)
        },
      })
    },
    [removeQuestion, restoreQuestion, setOpen]
  )

  const addSuggested = (questions: DraftQuestion[]) => {
    setUndo(null)
    replaceQuestions([...questionsNow().filter((question) => !isBlank(question)), ...questions])
  }

  const replaceWithSuggested = (questions: DraftQuestion[]) => {
    const before = questionsNow()
    replaceQuestions(questions)
    setUndo({
      key: 'replaced',
      index: 0,
      message: 'Your earlier questions were replaced.',
      run: () => replaceQuestions(before),
    })
  }

  const runUndo = () => {
    undo?.run()
    setUndo(null)
  }

  return {
    openIds,
    newId,
    undo,
    setOpen,
    add,
    duplicate,
    move,
    remove,
    addSuggested,
    replaceWithSuggested,
    runUndo,
    dismissUndo: () => setUndo(null),
  }
}
