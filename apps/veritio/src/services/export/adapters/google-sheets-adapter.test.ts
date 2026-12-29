import { beforeEach, describe, expect, it, vi } from 'vitest'

const { executeAction } = vi.hoisted(() => ({ executeAction: vi.fn() }))
vi.mock('../../composio/index', () => ({ executeAction }))

import { GoogleSheetsAdapter } from './google-sheets-adapter'

describe('the Google Sheets export', () => {
  beforeEach(() => executeAction.mockReset().mockResolvedValue({ data: { spreadsheetId: 'sheet' } }))

  it('writes formulas in answers as text, and leaves numbers alone', async () => {
    const adapter = new GoogleSheetsAdapter()
    await adapter.initialize({ jobId: 'job', userId: 'user', studyId: 'study', integration: 'googlesheets', format: 'raw', options: {} })
    const { success } = await adapter.writeBatch({ sheetName: 'Sheet1', headers: ['Answer', 'Time'], rows: [['=IMPORTXML("https://example.test")', -5], ['- twice a month', '-5']] })
    expect(success).toBe(true)
    expect(executeAction.mock.lastCall?.[2].values).toEqual([['Answer', 'Time'], [`'=IMPORTXML("https://example.test")`, -5], [`'- twice a month`, '-5']])
  })
})
