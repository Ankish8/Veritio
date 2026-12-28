import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from './alert-dialog'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from './dialog'

const PARTS = {
  dialog: [Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose],
  confirmation: [AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel],
} as const

function Page({ kind, next }: { kind: keyof typeof PARTS; next?: boolean }) {
  const [open, setOpen] = useState(false)
  const [Root, Content, Title, Description, Cancel] = PARTS[kind]
  return (
    <>
      <button id="opener" onClick={() => setOpen(true)} />
      <Root open={open} onOpenChange={setOpen}>
        <Content>
          <Title>Delete it?</Title>
          <Description>This stays.</Description>
          <Cancel id="cancel" onClick={() => next && setTimeout(() => document.getElementById('next')?.focus())} />
        </Content>
      </Root>
      <input id="next" />
    </>
  )
}

describe('useReturnFocus', () => {
  const page = document.body.appendChild(document.createElement('div'))
  let root: ReturnType<typeof createRoot>
  const get = (id: string) => document.getElementById(id)!
  const click = (id: string) => act(async () => get(id).click())

  /** The test page can't tell a keyboard from a mouse, so the test does. */
  const openAndCancel = async (by: 'keyboard' | 'mouse', content: React.ReactNode) => {
    await act(async () => root.render(content))
    const matches = Element.prototype.matches
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
      return selector === ':focus-visible' ? by === 'keyboard' : matches.call(this, selector)
    })
    get('opener').focus()
    await click('opener')
    expect(document.activeElement).not.toBe(get('opener'))
    await click('cancel')
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(document.getElementById('cancel')).toBeNull()
  }

  beforeEach(() => {
    root = createRoot(page)
  })
  afterEach(async () => {
    vi.restoreAllMocks()
    await act(async () => root.unmount())
  })

  it.each(['dialog', 'confirmation'] as const)('goes back to the button that opened a %s', async (kind) => {
    await openAndCancel('keyboard', <Page kind={kind} />)
    expect(document.activeElement).toBe(get('opener'))
  })

  it('changes nothing for people with a mouse', async () => {
    await openAndCancel('mouse', <Page kind="dialog" />)
    expect(document.activeElement).toBe(document.body)
  })

  it('leaves the focus where it went in the meantime', async () => {
    await openAndCancel('keyboard', <Page kind="dialog" next />)
    expect(document.activeElement).toBe(get('next'))
  })
})
