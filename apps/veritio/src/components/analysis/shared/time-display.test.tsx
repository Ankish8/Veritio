import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { TimeDisplay } from '@veritio/analysis-shared'

const shown = (...times: number[]) => renderToStaticMarkup(<TimeDisplay avgMs={0} times={times} />)

it('shows the time in the middle', () => {
  expect(shown(341_000, 60_000, 197_000)).toContain('3m 17s')
})

it('shows the average of the two in the middle for an even number of people', () => {
  expect(shown(341_000, 197_000)).toContain('4m 29s')
  expect(shown(600_000, 341_000, 197_000, 10_000)).toContain('4m 29s')
})
