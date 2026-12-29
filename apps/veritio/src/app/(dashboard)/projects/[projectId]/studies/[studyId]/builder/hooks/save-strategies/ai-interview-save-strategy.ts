/**
 * AI Interview Save Strategy
 *
 * The interview guide is one document with its own endpoint. Nothing about it
 * goes into the study's settings, because participants' browsers receive those.
 */

import { throwOnServerError } from '@/lib/utils/retry'
import { selectAiInterviewIsDirty, useAiInterviewBuilderStore } from '@/stores/study-builder'
import type { SaveContext, SaveResult, SaveStrategy, SaveStatus } from './types'
import {
  captureFlowDataSnapshot,
  extendSettings,
  handleSaveResults,
  markContentSavedIfUnchanged,
  markFlowSavedIfUnchanged,
  saveFlowQuestions,
  saveStudySettings,
  withAutosaveRetry,
} from './save-utils'

export const aiInterviewSaveStrategy: SaveStrategy = {
  async save({ studyId, flowStore, isFlowDirty, authFetch, stores }: SaveContext): Promise<SaveResult> {
    const contentStore = useAiInterviewBuilderStore.getState()
    const isContentDirty = selectAiInterviewIsDirty(contentStore)

    if (!isContentDirty && !isFlowDirty) {
      return { saved: false, savedTypes: [] }
    }

    const setStatus = (status: SaveStatus) => {
      if (isContentDirty) stores.setAiInterviewSaveStatus(status)
      if (isFlowDirty) stores.setFlowSaveStatus(status)
    }

    setStatus('saving')

    // Capture exactly what is sent, so edits made during the request stay dirty
    const sentContent = structuredClone({ guide: contentStore.guide })
    const sentFlow = captureFlowDataSnapshot(flowStore)

    try {
      const savePromises: Promise<Response>[] = []

      if (isContentDirty) {
        savePromises.push(
          withAutosaveRetry((signal) =>
            authFetch(`/api/studies/${studyId}/interview-guide`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(sentContent),
              signal,
            }).then(throwOnServerError)
          )
        )
      }

      if (isFlowDirty) {
        savePromises.push(
          saveStudySettings(studyId, extendSettings({}, flowStore), flowStore, authFetch),
          saveFlowQuestions(studyId, flowStore, authFetch)
        )
      }

      await handleSaveResults(savePromises, setStatus)
    } catch (error) {
      setStatus('error')
      throw error
    }

    const savedTypes: SaveResult['savedTypes'] = []
    if (isContentDirty) {
      markContentSavedIfUnchanged(useAiInterviewBuilderStore, sentContent, contentStore._version, () => ({
        guide: useAiInterviewBuilderStore.getState().guide,
      }))
      savedTypes.push('content')
    }
    if (isFlowDirty) {
      markFlowSavedIfUnchanged(sentFlow, flowStore._version, 'AI Interview')
      savedTypes.push('flow')
    }
    return { saved: true, savedTypes }
  },
}
