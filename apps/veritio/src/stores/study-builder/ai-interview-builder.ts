/**
 * AI Interview Builder Store
 *
 * The interview guide while it is being written. The guide is one document, so
 * it is also loaded, saved and recovered as one.
 */

import { useShallow } from 'zustand/react/shallow'
import { emptyGuide, newQuestionId, type DraftQuestion, type GuideDraft } from '@veritio/interview-engine'
import { createBuilderStore } from '@veritio/prototype-test/stores/factory'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'

interface AiInterviewData {
  guide: GuideDraft
}

type GuideDetails = Omit<GuideDraft, 'version' | 'questions'>
type QuestionDetails = Omit<DraftQuestion, 'id'>

interface AiInterviewExtensions {
  updateGuide: (updates: Partial<GuideDetails>) => void

  /** Adding returns the new id, or null when the guide is full. */
  addQuestion: () => string | null
  duplicateQuestion: (id: string) => string | null
  updateQuestion: (id: string, updates: Partial<QuestionDetails>) => void
  moveQuestion: (id: string, toIndex: number) => void
  removeQuestion: (id: string) => void
  /** Puts a removed question back, also when others came or went in the meantime. */
  restoreQuestion: (question: DraftQuestion, index: number) => void

  replaceQuestions: (questions: DraftQuestion[]) => void

  loadFromApi: (data: AiInterviewData & { studyId: string }) => void
}

const has = (questions: DraftQuestion[], id: string) => questions.some((question) => question.id === id)

function insertAt<T>(items: T[], index: number, item: T): T[] {
  return [...items.slice(0, index), item, ...items.slice(index)]
}

const { useStore, useIsDirty } = createBuilderStore<AiInterviewData, AiInterviewData, AiInterviewExtensions>({
  name: 'ai-interview-builder',
  dataFields: { fields: ['guide'] },
  defaults: { guide: emptyGuide() },
  // With the snapshot, unsaved changes can still be told apart from the saved guide on the next visit
  customPartialize: ['guide', '_snapshot', 'studyId', '_version', '_savedVersion', 'lastSavedAt'],

  extensions: (set, get) => {
    const setQuestions = (change: (questions: DraftQuestion[]) => DraftQuestion[]) => {
      const { guide } = get()
      const questions = change(guide.questions)
      if (questions !== guide.questions) set({ guide: { ...guide, questions: questions.slice(0, GUIDE_LIMITS.questions) } })
    }

    return {
      updateGuide: (updates) => set({ guide: { ...get().guide, ...updates } }),

      addQuestion: () => {
        if (get().guide.questions.length >= GUIDE_LIMITS.questions) return null
        const id = newQuestionId()
        setQuestions((questions) => [
          ...questions,
          { id, ask: '', covers: [], required: true, probing: 'light', show: null },
        ])
        return id
      },

      duplicateQuestion: (id) => {
        const { questions } = get().guide
        const index = questions.findIndex((question) => question.id === id)
        if (index === -1 || questions.length >= GUIDE_LIMITS.questions) return null
        const copy = { ...structuredClone(questions[index]), id: newQuestionId() }
        setQuestions((current) => insertAt(current, index + 1, copy))
        return copy.id
      },

      updateQuestion: (id, updates) =>
        setQuestions((questions) =>
          has(questions, id)
            ? questions.map((question) => (question.id === id ? { ...question, ...updates } : question))
            : questions
        ),

      moveQuestion: (id, toIndex) =>
        setQuestions((questions) => {
          const question = questions.find((candidate) => candidate.id === id)
          if (!question || questions.indexOf(question) === toIndex) return questions
          return insertAt(questions.filter((candidate) => candidate.id !== id), toIndex, question)
        }),

      removeQuestion: (id) =>
        setQuestions((questions) =>
          has(questions, id) ? questions.filter((question) => question.id !== id) : questions
        ),

      restoreQuestion: (question, index) =>
        setQuestions((questions) =>
          has(questions, question.id) || questions.length >= GUIDE_LIMITS.questions
            ? questions
            : insertAt(questions, index, question)
        ),

      replaceQuestions: (questions) => setQuestions(() => questions),
    } as AiInterviewExtensions
  },
})

export const useAiInterviewBuilderStore = useStore
export const useAiInterviewIsDirty = useIsDirty

type AiInterviewStoreState = ReturnType<typeof useAiInterviewBuilderStore.getState>
export const selectAiInterviewIsDirty = (state: AiInterviewStoreState): boolean => state._version !== state._savedVersion

export const useAiInterviewGuide = () => useAiInterviewBuilderStore((state) => state.guide)

export const useAiInterviewActions = () =>
  useAiInterviewBuilderStore(
    useShallow((state) => ({
      updateGuide: state.updateGuide,
      addQuestion: state.addQuestion,
      duplicateQuestion: state.duplicateQuestion,
      updateQuestion: state.updateQuestion,
      moveQuestion: state.moveQuestion,
      removeQuestion: state.removeQuestion,
      restoreQuestion: state.restoreQuestion,
      replaceQuestions: state.replaceQuestions,
    }))
  )
