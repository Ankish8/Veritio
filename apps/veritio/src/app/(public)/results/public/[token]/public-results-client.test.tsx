import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildPublicResultsPayload, resolveSharedSections } from '@/services/results/public-results-payload'
import { PublicResultsClient } from './public-results-client'

const accountSettings = vi.hoisted(() => vi.fn(() => ({ preferences: undefined, isLoading: false })))
vi.mock('@/hooks/use-user-preferences', () => ({ useUserPreferences: accountSettings }))

let root: Root
let container: HTMLDivElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const participants = [{ id: 'person-1', status: 'completed', started_at: '2026-12-28T10:00:00Z', completed_at: '2026-12-28T10:05:00Z' }]

/** Opens the page with one written answer, the way page.tsx hands it over. */
async function openPage(studyType: string, section: string, shared: Record<string, boolean>) {
  const sharedMetrics = resolveSharedSections(shared)
  const results = {
    participants,
    flowQuestions: [{ id: 'q1', section, position: 0, question_type: 'multi_line_text', question_text: 'What would you change?', config: {} }],
    flowResponses: [{ id: 'a1', participant_id: 'person-1', question_id: 'q1', response_value: 'Bigger buttons', created_at: '2026-12-28T10:04:00Z' }],
  }
  await act(async () => {
    root.render(
      <PublicResultsClient
        contentOnly
        token="token"
        data={{
          study: { id: 'study-1', title: '', type: studyType },
          sharedMetrics,
          fullResults: buildPublicResultsPayload(studyType, sharedMetrics, results),
        }}
      />
    )
  })
}

describe('PublicResultsClient', () => {
  // The panel behind each written answer needs a provider the public layout
  // does not have. Without it the whole page turned into an error screen.
  it.each([
    ['survey', 'survey', { analysis: true }],
    ['survey', 'post_study', { questionnaire: true }],
    ['card_sort', 'post_study', { questionnaire: true }],
    ['tree_test', 'post_study', { questionnaire: true }],
    ['first_click', 'post_study', { questionnaire: true }],
    ['first_impression', 'post_study', { questionnaire: true }],
    ['live_website_test', 'post_study', { questionnaire: true }],
  ])('shows written answers on a shared %s page (%s questions)', async (studyType, section, shared) => {
    await openPage(studyType, section, shared)

    await vi.waitFor(() => expect(container.textContent).toContain('Bigger buttons'), { timeout: 10_000 })
  }, 15_000)

  // Visitors have no account. Asking for their settings fails and sends them
  // away to the sign-in page.
  it('opens the Events Explorer without asking for account settings', async () => {
    const sharedMetrics = resolveSharedSections({ analysis: true })
    const results = { participants, study: { settings: { mode: 'snippet' } }, tasks: [], metrics: { taskMetrics: [] } }
    await act(async () => {
      root.render(
        <PublicResultsClient
          contentOnly
          token="token"
          data={{
            study: { id: 'study-1', title: '', type: 'live_website_test' },
            sharedMetrics,
            fullResults: buildPublicResultsPayload('live_website_test', sharedMetrics, results),
          }}
        />
      )
    })

    const tab = await vi.waitFor(() => {
      const found = [...container.querySelectorAll('[role=tab]')].find((el) => el.textContent?.includes('Events Explorer'))
      expect(found).toBeTruthy()
      return found!
    }, { timeout: 10_000 })
    await act(async () => {
      tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    })

    await vi.waitFor(() => expect(container.textContent).toContain('Event Log'), { timeout: 10_000 })
    expect(accountSettings).not.toHaveBeenCalled()
    expect(container.querySelector('[aria-label="Regenerate AI labels"]')).toBeNull()
  }, 25_000)
})
