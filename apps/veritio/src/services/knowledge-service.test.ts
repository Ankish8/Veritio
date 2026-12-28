import { describe, expect, it } from 'vitest'
import type { KnowledgeArticle } from '@veritio/study-types'
import { withoutInterviewArticles } from './knowledge-service'

const article = (slug: string, contexts: string[]) => ({ slug, contexts }) as KnowledgeArticle

describe('withoutInterviewArticles', () => {
  it('leaves out only what is about interviews and nothing else', () => {
    const articles = [
      article('only-interviews', ['ai-interview.interview-guide', 'ai-interview.details']),
      article('every-study-type', ['survey.details', 'ai-interview.details']),
      article('no-context', []),
    ]
    expect(withoutInterviewArticles(articles).map(({ slug }) => slug)).toEqual(['every-study-type', 'no-context'])
  })
})
