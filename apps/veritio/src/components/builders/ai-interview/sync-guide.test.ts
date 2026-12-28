import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { applyAwarenessUpdate, Awareness, encodeAwarenessUpdate } from 'y-protocols/awareness'
import { emptyGuide, type GuideDraft } from '@veritio/interview-engine'
import { selectAiInterviewIsDirty, useAiInterviewBuilderStore } from '@/stores/study-builder'
import { readGuide, writeGuide } from './shared-guide'
import { isOpenElsewhere, refreshDraft, syncGuide } from './sync-guide'

const guide = (goal: string): GuideDraft => ({ ...emptyGuide(), goal })
const store = () => useAiInterviewBuilderStore.getState()
const isDirty = () => selectAiInterviewIsDirty(store())

/** Another person's browser, connected to ours. */
function teammate(ours: { doc: Y.Doc; awareness: Awareness }) {
  const doc = new Y.Doc()
  const awareness = new Awareness(doc)
  const shared = doc.getMap<unknown>('interviewGuide')
  let isConnected = true
  const wire = (from: Y.Doc, to: Y.Doc) =>
    from.on('update', (update: Uint8Array, origin: unknown) => {
      if (isConnected && origin !== 'wire') Y.applyUpdate(to, update, 'wire')
    })
  wire(doc, ours.doc)
  wire(ours.doc, doc)
  return {
    shared,
    write: (goal: string) => doc.transact(() => writeGuide(shared, guide(goal))),
    keepsGuide: () => {
      awareness.setLocalStateField('keepsInterviewGuide', true)
      applyAwarenessUpdate(ours.awareness, encodeAwarenessUpdate(awareness, [awareness.clientID]), 'wire')
    },
    disconnect: () => {
      isConnected = false
    },
    reconnect: () => {
      isConnected = true
      Y.applyUpdate(ours.doc, Y.encodeStateAsUpdate(doc), 'wire')
      Y.applyUpdate(doc, Y.encodeStateAsUpdate(ours.doc), 'wire')
    },
    leave: () => awareness.destroy(),
  }
}

describe('syncGuide', () => {
  let ours: { doc: Y.Doc; awareness: Awareness }
  let theirs: ReturnType<typeof teammate>
  let stop = () => {}

  const start = (canEdit = true) => {
    stop = syncGuide({ ...ours, studyId: 'study', canEdit })
  }

  beforeEach(() => {
    const doc = new Y.Doc()
    ours = { doc, awareness: new Awareness(doc) }
    theirs = teammate(ours)
    store().loadFromApi({ studyId: 'study', guide: guide('Saved') })
  })

  afterEach(() => {
    stop()
    ours.awareness.destroy()
    theirs.leave()
  })

  it('starts with the saved guide when nobody else is there, not with an old shared one', () => {
    theirs.write('From last week')
    start()
    expect(store().guide.goal).toBe('Saved')
    expect(readGuide(theirs.shared)?.goal).toBe('Saved')
    expect(isDirty()).toBe(false)
  })

  it('starts with what someone else is working on right now', () => {
    theirs.write('Not saved yet')
    theirs.keepsGuide()
    start()
    expect(store().guide.goal).toBe('Not saved yet')
  })

  it('passes changes on in both directions, and saves those it received', () => {
    start()
    store().updateGuide({ goal: 'Ours' })
    expect(readGuide(theirs.shared)?.goal).toBe('Ours')

    store().markSaved()
    theirs.write('Theirs')
    expect(store().guide.goal).toBe('Theirs')
    expect(isDirty()).toBe(true)
  })

  it('brings changes together that were made while the connection was down', () => {
    start()
    theirs.disconnect()
    store().updateGuide({ minutes: 40 })
    theirs.write('Written meanwhile')
    theirs.reconnect()
    expect(store().guide).toMatchObject({ goal: 'Written meanwhile', minutes: 40 })
    expect(readGuide(theirs.shared)).toEqual(store().guide)
  })

  it('lets viewers follow along without ever writing or saving', () => {
    theirs.write('From last week')
    start(false)
    expect(store().guide.goal).toBe('Saved')
    expect(readGuide(theirs.shared)?.goal).toBe('From last week')
    expect(isOpenElsewhere(ours.awareness)).toBe(false)
    expect(ours.awareness.getLocalState()).not.toMatchObject({ keepsInterviewGuide: true })

    theirs.write('Live')
    expect(store().guide.goal).toBe('Live')
    expect(isDirty()).toBe(false)
  })

  it('leaves another study alone', () => {
    start()
    store().loadFromApi({ studyId: 'another', guide: guide('Another study') })
    expect(readGuide(theirs.shared)?.goal).toBe('Saved')
    theirs.write('For the first study')
    expect(store().guide.goal).toBe('Another study')
  })
})

describe('refreshDraft', () => {
  /** Leaves with what is in the store and comes back to it later. */
  const comeBack = async () => {
    const kept = localStorage.getItem('ai-interview-builder')!
    store().reset()
    localStorage.setItem('ai-interview-builder', kept)
    await (useAiInterviewBuilderStore as unknown as { persist: { rehydrate: () => Promise<void> } }).persist.rehydrate()
  }

  beforeEach(() => store().loadFromApi({ studyId: 'study', guide: guide('Saved') }))

  it('keeps what a teammate saved between two visits', async () => {
    store().updateGuide({ goal: 'Typed just before leaving' })
    await comeBack()
    refreshDraft({ ...guide('From a teammate'), minutes: 45 })
    expect(store().guide).toEqual({ ...guide('Typed just before leaving'), minutes: 45 })
    expect(isDirty()).toBe(true)
  })

  it('changes nothing when nobody saved anything in between', async () => {
    store().updateGuide({ goal: 'Typed just before leaving' })
    await comeBack()
    const version = store()._version
    refreshDraft(guide('Saved'))
    expect(store()._version).toBe(version)
  })
})
