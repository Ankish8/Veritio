import type { StudyFlowSettings, StudyFlowQuestion } from '@veritio/study-types/study-flow-types'

// =============================================================================
// TYPES
// =============================================================================

export interface ProgressiveRevealState {
  revealedQuestionIds: Set<string>
  activeQuestionId: string | null
}

// =============================================================================
// PROGRESSIVE REVEAL LOGIC
// =============================================================================

/**
 * Checks if progressive mode is enabled.
 */
export function isProgressiveMode(
  flowSettings: StudyFlowSettings,
  studyType: 'card_sort' | 'tree_test' | 'survey' | 'prototype_test' | 'first_click' | 'first_impression' | 'live_website_test' | 'ai_interview' | null
): boolean {
  if (studyType !== 'survey') return false
  return flowSettings.pagination?.mode === 'progressive'
}

/**
 * Shows the first question, or everything up to the last one that was shown or answered.
 * Whoever comes back also gets the question after it, because nothing else brings it up.
 */
export function initializeProgressiveReveal(
  state: ProgressiveRevealState,
  visibleQuestions: StudyFlowQuestion[],
  responses: ReadonlyMap<string, unknown>
): ProgressiveRevealState {
  const ids = visibleQuestions.map(({ id }) => id)
  const lastShown = ids.map((id) => state.revealedQuestionIds.has(id)).lastIndexOf(true)
  const lastAnswered = ids.map((id) => responses.has(id)).lastIndexOf(true)
  const isBack = lastAnswered > lastShown

  const revealed = ids.slice(0, isBack ? lastAnswered + 2 : Math.max(lastShown, 0) + 1)
  const isActiveShown = state.activeQuestionId !== null && revealed.includes(state.activeQuestionId)
  return {
    revealedQuestionIds: new Set(revealed),
    activeQuestionId: isActiveShown ? state.activeQuestionId : (revealed[revealed.length - 1] ?? null),
  }
}

/**
 * Reveals a specific question.
 */
export function revealQuestion(
  state: ProgressiveRevealState,
  questionId: string
): ProgressiveRevealState {
  if (state.revealedQuestionIds.has(questionId)) {
    return state
  }

  const newRevealed = new Set(state.revealedQuestionIds)
  newRevealed.add(questionId)

  return {
    revealedQuestionIds: newRevealed,
    activeQuestionId: questionId,
  }
}

/**
 * Reveals the next unrevealed question after the active question.
 */
export function revealNextQuestion(
  state: ProgressiveRevealState,
  visibleQuestions: StudyFlowQuestion[]
): ProgressiveRevealState {
  if (visibleQuestions.length === 0) {
    return state
  }

  const { revealedQuestionIds, activeQuestionId } = state

  // Find the next unrevealed question
  let foundCurrent = false
  for (const question of visibleQuestions) {
    // If we haven't found the active question yet, skip
    if (activeQuestionId && question.id !== activeQuestionId && !foundCurrent) {
      if (revealedQuestionIds.has(question.id)) continue
    }

    // Found the current active question
    if (question.id === activeQuestionId) {
      foundCurrent = true
      continue
    }

    // This is the next question after the active one
    if (foundCurrent || !activeQuestionId) {
      const newRevealed = new Set(revealedQuestionIds)
      newRevealed.add(question.id)
      return {
        revealedQuestionIds: newRevealed,
        activeQuestionId: question.id,
      }
    }
  }

  // No more questions to reveal - stay on current state
  return state
}

/**
 * Sets the active question.
 */
export function setActiveQuestion(
  state: ProgressiveRevealState,
  questionId: string | null
): ProgressiveRevealState {
  return {
    ...state,
    activeQuestionId: questionId,
  }
}
