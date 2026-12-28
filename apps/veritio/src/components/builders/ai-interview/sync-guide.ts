import type * as Y from 'yjs'
import type { Awareness } from 'y-protocols/awareness'
import type { GuideDraft } from '@veritio/interview-engine'
import { useAiInterviewBuilderStore } from '@/stores/study-builder'
import { isSame, mergeGuides, readGuide, writeGuide } from './shared-guide'

/** Marks changes that came from this browser. */
const OURS = 'interview-guide'

/** Tells the others that somebody keeps the shared guide up to date. */
const KEEPS_GUIDE = 'keepsInterviewGuide'

/**
 * The shared guide outlives the people who wrote it, and somebody may save the
 * study without it. So it only counts while someone else is working on it.
 */
export function isOpenElsewhere(awareness: Awareness | null | undefined): boolean {
  if (!awareness) return false
  return [...awareness.getStates()].some(([client, state]) => client !== awareness.clientID && state[KEEPS_GUIDE] === true)
}

interface SyncGuideOptions {
  doc: Y.Doc
  awareness: Awareness
  studyId: string
  canEdit: boolean
}

/** Keeps the guide in this tab and the shared one the same until the returned function is called. */
export function syncGuide({ doc, awareness, studyId, canEdit }: SyncGuideOptions): () => void {
  const store = useAiInterviewBuilderStore
  const shared = doc.getMap<unknown>('interviewGuide')

  const send = () => {
    const state = store.getState()
    if (canEdit && state.studyId === studyId) doc.transact(() => writeGuide(shared, state.guide), OURS)
  }

  const receive = () => {
    const state = store.getState()
    const guide = readGuide(shared)
    if (!guide || state.studyId !== studyId || isSame(guide, state.guide)) return
    // Whoever can edit also saves what they received, in case the other person's connection drops first.
    if (canEdit) state.updateGuide(guide)
    else state.loadFromApi({ guide, studyId })
  }

  const onSharedChange = (_events: unknown, { origin }: Y.Transaction) => {
    if (origin !== OURS) receive()
  }

  if (isOpenElsewhere(awareness)) receive()
  else send()

  shared.observe(onSharedChange)
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.guide !== previous.guide) send()
  })
  if (canEdit) awareness.setLocalStateField(KEEPS_GUIDE, true)

  return () => {
    shared.unobserve(onSharedChange)
    unsubscribe()
    awareness.setLocalStateField(KEEPS_GUIDE, false)
  }
}

/**
 * Changes that were not saved on an earlier visit wait in this browser. Meanwhile
 * somebody may have saved the guide, and that must not get lost when they are saved now.
 */
export function refreshDraft(saved: GuideDraft): void {
  const { guide, _snapshot, updateGuide } = useAiInterviewBuilderStore.getState()
  if (!_snapshot) return
  const merged = mergeGuides({ before: _snapshot.guide, here: guide, saved })
  if (!isSame(merged, guide)) updateGuide(merged)
}
