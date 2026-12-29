import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createExportFilename } from './utils'

describe('createExportFilename', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 29, 1, 30))
  })
  afterEach(() => vi.useRealTimers())

  it.each([
    ['Paying bills: at home?', 'paying_bills_at_home_answers_2026-12-29.csv'],
    ['घर के बिल', 'घर_के_बिल_answers_2026-12-29.csv'],
    ['Überblick über Café-Besuche', 'überblick_über_café_besuche_answers_2026-12-29.csv'],
  ])('keeps the letters of every language: %s', (title, name) => {
    expect(createExportFilename(title, 'answers', 'csv')).toBe(name)
  })
})
