import { SWRConfig } from 'swr'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const browser = vi.hoisted(() => ({
  flag: { enabled: false, isLoading: false },
  searchParams: new URLSearchParams(),
}))
vi.mock('./use-feature-flag', () => ({ useFeatureFlag: () => browser.flag }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/projects/project/studies/study/builder',
  useSearchParams: () => browser.searchParams,
}))

import { renderHook } from '@/test/render-hook'
import { SWR_KEYS } from '@/lib/swr'
import { useKnowledgeArticles, useKnowledgeBaseContext } from './use-knowledge-base'

const ARTICLES = [
  { slug: 'general', title: 'Setting up', category: 'Getting Started', priority: 85, contexts: ['survey.details', 'ai-interview.details'] },
  { slug: 'interviews', title: 'Write a guide', category: 'AI Interview', priority: 95, contexts: ['ai-interview.details'] },
]

describe('help for AI interviews', () => {
  let unmount = () => {}

  const open = () => {
    const hook = renderHook(
      () => useKnowledgeArticles({ context: 'ai-interview.details' }),
      (children) => (
        <SWRConfig value={{ provider: () => new Map(), fallback: { [SWR_KEYS.knowledgeArticles]: ARTICLES }, revalidateIfStale: false }}>
          {children}
        </SWRConfig>
      )
    )
    unmount = hook.unmount
    const { articles, categories, isLoading } = hook.result.current
    return { slugs: articles.map(({ slug }) => slug), categories, isLoading }
  }

  beforeEach(() => {
    browser.flag = { enabled: false, isLoading: false }
  })
  afterEach(() => unmount())

  it('comes first for people who can use them', () => {
    browser.flag.enabled = true
    expect(open()).toEqual({ slugs: ['interviews', 'general'], categories: ['AI Interview', 'Getting Started'], isLoading: false })
  })

  it('stays out of sight for everyone else', () => {
    expect(open()).toEqual({ slugs: ['general'], categories: ['Getting Started'], isLoading: false })
  })

  it('is not there yet while the access is being checked', () => {
    browser.flag.isLoading = true
    expect(open()).toEqual({ slugs: ['general'], categories: ['Getting Started'], isLoading: true })
  })
})

describe('useKnowledgeBaseContext', () => {
  it.each([
    ['tab=interview-guide', 'ai-interview.interview-guide'],
    ['tab=details&studyType=ai_interview', 'ai-interview.details'],
  ])('knows an interview from %s', (query, context) => {
    browser.searchParams = new URLSearchParams(query)
    const { result, unmount } = renderHook(() => useKnowledgeBaseContext())
    expect(result.current).toBe(context)
    unmount()
  })
})
