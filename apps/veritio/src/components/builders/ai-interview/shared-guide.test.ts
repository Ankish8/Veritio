import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { emptyGuide, type DraftQuestion, type GuideDraft } from '@veritio/interview-engine'
import { mergeGuides, readGuide, writeGuide } from './shared-guide'

const question = (id: string, changes: Partial<DraftQuestion> = {}): DraftQuestion => ({
  id,
  ask: `Tell me about ${id}.`,
  covers: ['When it was'],
  required: true,
  probing: 'light',
  show: null,
  ...changes,
})

const guide = (ids: string[]): GuideDraft => ({
  ...emptyGuide(),
  goal: 'Find out how people pay their bills.',
  questions: ids.map((id) => question(id)),
})

/** Two people who started with the same guide and then lost sight of each other for a moment. */
function twoPeople(start: GuideDraft) {
  const people = [new Y.Doc(), new Y.Doc()].map((doc) => ({ doc, shared: doc.getMap<unknown>('guide') }))
  const [mia, tom] = people
  const meet = () => {
    Y.applyUpdate(tom.doc, Y.encodeStateAsUpdate(mia.doc))
    Y.applyUpdate(mia.doc, Y.encodeStateAsUpdate(tom.doc))
    expect(readGuide(mia.shared)).toEqual(readGuide(tom.shared))
    return readGuide(mia.shared)!
  }
  writeGuide(mia.shared, start)
  meet()
  return { mia: mia.shared, tom: tom.shared, meet }
}

const change = (shared: Y.Map<unknown>, how: (guide: GuideDraft) => GuideDraft) =>
  writeGuide(shared, how(readGuide(shared)!))

describe('the shared guide', () => {
  it('comes back as it was written', () => {
    const { mia } = twoPeople({
      ...guide(['a', 'b']),
      language: 'hi',
      minutes: 30,
      questions: [question('a', { show: { kind: 'link', url: 'https://example.com', label: 'The page' } }), question('b')],
    })
    expect(readGuide(mia)).toMatchObject({ language: 'hi', minutes: 30, questions: [{ id: 'a', show: { label: 'The page' } }, { id: 'b' }] })
  })

  it('is nothing before anyone wrote one', () => {
    expect(readGuide(new Y.Doc().getMap('guide'))).toBeNull()
  })

  it('writes only what changed', () => {
    const doc = new Y.Doc()
    const shared = doc.getMap<unknown>('guide')
    writeGuide(shared, guide(['a', 'b']))

    const changed: string[] = []
    shared.observe((event) => changed.push(...event.keysChanged))
    doc.transact(() => writeGuide(shared, guide(['a', 'b'])))
    expect(changed).toEqual([])

    doc.transact(() => change(shared, (g) => ({ ...g, questions: [question('a', { ask: 'Something else?' }), question('b')] })))
    expect(changed).toEqual(['a/ask'])
  })

  it('keeps what two people changed at the same time, also in the same question', () => {
    const { mia, tom, meet } = twoPeople(guide(['a', 'b']))
    change(mia, (g) => ({ ...g, goal: 'A new goal for this study.', questions: [question('a', { ask: 'From Mia?' }), question('b')] }))
    change(tom, (g) => ({ ...g, minutes: 15, questions: [question('a', { probing: 'deep' }), question('b')] }))
    expect(meet()).toMatchObject({
      goal: 'A new goal for this study.',
      minutes: 15,
      questions: [{ id: 'a', ask: 'From Mia?', probing: 'deep' }, { id: 'b' }],
    })
  })

  it('keeps both questions when two people add one at the same time', () => {
    const { mia, tom, meet } = twoPeople(guide(['a']))
    change(mia, (g) => ({ ...g, questions: [...g.questions, question('m')] }))
    change(tom, (g) => ({ ...g, questions: [...g.questions, question('t')] }))
    const ids = meet().questions.map(({ id }) => id)
    expect(ids[0]).toBe('a')
    expect([...ids].sort()).toEqual(['a', 'm', 't'])
  })

  it('does not bring back half of a question that someone removed', () => {
    const { mia, tom, meet } = twoPeople(guide(['a', 'b']))
    change(mia, (g) => ({ ...g, questions: g.questions.filter(({ id }) => id !== 'b') }))
    change(tom, (g) => ({ ...g, questions: [question('a'), question('b', { ask: 'Still typing here' })] }))
    expect(meet().questions.map(({ id }) => id)).toEqual(['a'])

    change(tom, (g) => g)
    expect([...tom.keys()].filter((key) => key.startsWith('b/'))).toEqual([])
  })

  it('never has more questions than a guide can hold', () => {
    const ids = Array.from({ length: 29 }, (_, index) => `q${index + 10}`)
    const { mia, tom, meet } = twoPeople(guide(ids))
    change(mia, (g) => ({ ...g, questions: [...g.questions, question('m')] }))
    change(tom, (g) => ({ ...g, questions: [...g.questions, question('t')] }))
    expect(meet().questions).toHaveLength(30)
  })
})

describe('changes that were not saved on an earlier visit', () => {
  const before = guide(['a', 'b'])

  it('go on top of what somebody else saved since', () => {
    const here = { ...before, goal: 'Typed just before leaving.' }
    const saved = {
      ...before,
      goal: 'From a teammate.',
      minutes: 30,
      questions: [question('a', { ask: 'From a teammate?' }), question('c'), question('b')],
    }
    expect(mergeGuides({ before, here, saved })).toEqual({ ...saved, goal: 'Typed just before leaving.' })
  })

  it('stay complete when nobody or only this browser saved something since', () => {
    const here = { ...before, goal: 'All of the words.', questions: [question('b', { covers: [] })] }
    expect(mergeGuides({ before, here, saved: before })).toEqual(here)
    expect(mergeGuides({ before, here, saved: { ...before, goal: 'All of' } })).toEqual(here)
  })

  it('add questions next to those of somebody else', () => {
    const here = { ...before, questions: [...before.questions, question('mine')] }
    const saved = { ...before, questions: [question('a'), question('theirs')] }
    expect(mergeGuides({ before, here, saved }).questions.map(({ id }) => id)).toEqual(['a', 'mine', 'theirs'])
  })
})
