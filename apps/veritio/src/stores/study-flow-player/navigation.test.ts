import { describe, expect, it } from 'vitest'
import { createStudyFlowSettings } from '@/lib/study-flow/defaults'
import type { FlowStep } from '@veritio/study-types/study-flow-types'
import { determineStartStep, findNextStep, isStepEnabled } from './navigation'

type StudyType = Parameters<typeof determineStartStep>[1]

/** As saved when a researcher, an import or the API has switched the instructions off. */
const settings = createStudyFlowSettings({
  welcome: { enabled: false, title: '', message: '' },
  activityInstructions: { enabled: false, title: '', part1: '' },
})

const startOf = (studyType: StudyType) => determineStartStep(settings, studyType, [], [], [])
const isEnabled = (studyType: StudyType) => (step: FlowStep) => isStepEnabled(step, settings, [], [], [], [], studyType, new Set())

describe('the consent of an interview', () => {
  it('comes first, also when the saved settings switch the instructions off', () => {
    expect(startOf('ai_interview')).toBe('instructions')
    expect(startOf('first_click')).toBe('activity')
  })

  it('is never passed by on the way to the interview', () => {
    expect(findNextStep('welcome', 'ai_interview', isEnabled('ai_interview'))).toBe('instructions')
    expect(findNextStep('welcome', 'first_click', isEnabled('first_click'))).toBe('activity')
  })
})
