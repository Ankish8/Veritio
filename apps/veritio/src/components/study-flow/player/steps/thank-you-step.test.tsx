import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import english from '@/i18n/messages/en-US.json'
import { useStudyFlowPlayerStore } from '@/stores/study-flow-player'
import { useRedirectCountdown } from '../use-redirect-countdown'
import { ThankYouStep } from './thank-you-step'

vi.mock('../use-redirect-countdown', () => ({
  useRedirectCountdown: vi.fn(({ redirectUrl }: { redirectUrl?: string }) => ({ countdown: 0, handleRedirect: vi.fn(), redirectUrl: redirectUrl ?? null })),
}))

const NEXT_PAGE = 'https://example.test/thanks'
const page = document.createElement('div')
const save = vi.fn<() => Promise<boolean>>()
let root: Root

const targets = () => vi.mocked(useRedirectCountdown).mock.calls.map(([{ redirectUrl }]) => redirectUrl)

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  const { flowSettings } = useStudyFlowPlayerStore.getState()
  useStudyFlowPlayerStore.setState({ flowSettings: { ...flowSettings, thankYou: { ...flowSettings.thankYou, title: 'Thank you', redirectUrl: NEXT_PAGE } } })
  document.body.append(page)
  root = createRoot(page)
})

afterEach(() => {
  act(() => root.unmount())
  page.remove()
  vi.useRealTimers()
})

async function open(): Promise<void> {
  await act(async () => {
    root.render(
      <NextIntlClientProvider locale="en-US" messages={english}>
        <ThankYouStep onComplete={save} />
      </NextIntlClientProvider>,
    )
  })
  await act(() => vi.advanceTimersByTimeAsync(200))
}

describe('ThankYouStep', () => {
  it('says thank you and leaves for the next website only when everything is saved', async () => {
    let finish = (_: boolean) => {}
    save.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    await open()
    expect(page.textContent).not.toContain('Thank you')
    expect(targets().every((url) => url === undefined)).toBe(true)

    await act(async () => finish(true))
    expect(page.textContent).toContain('Thank you')
    expect(targets().at(-1)).toBe(NEXT_PAGE)
  })

  it.each([
    ['with the button', () => page.querySelector('button')!.click()],
    ['by itself when they are back online', () => window.dispatchEvent(new Event('online'))],
  ])('tries again %s when the answers could not be saved', async (_, tryAgain) => {
    save.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    await open()
    expect(page.querySelector('[role=alert]')).not.toBeNull()
    expect(targets()).not.toContain(NEXT_PAGE)

    await act(async () => tryAgain())
    expect(save).toHaveBeenCalledTimes(2)
    expect(page.textContent).toContain('Thank you')
  })
})
