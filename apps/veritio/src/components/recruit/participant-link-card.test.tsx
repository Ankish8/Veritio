import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ParticipantLinkCard } from './participant-link-card'

const writeText = vi.fn(async () => {})
const page = document.body.appendChild(document.createElement('div'))
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  root = createRoot(page)
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

it('shows and copies the saved address, not the one in the field', async () => {
  await act(async () =>
    root.render(<ParticipantLinkCard studyCode="shop-talk" shareCode="abc123" urlSlug="taken-address" onUrlSlugChange={() => {}} onSave={async () => 'shop-talk'} isDraft={false} />)
  )
  const [box, copy] = [page.querySelector('.truncate')!, page.querySelector('button')!]
  expect(box.textContent).toMatch(/\/s\/shop-talk$/)

  await act(async () => copy.click())
  expect(writeText).toHaveBeenCalledExactlyOnceWith(box.textContent)
  expect(copy.textContent).toBe('Copied!')
})
