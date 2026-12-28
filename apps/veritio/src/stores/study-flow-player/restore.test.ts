import { beforeEach, describe, expect, it } from 'vitest'
import { createStudyFlowSettings } from '@/lib/study-flow/defaults'
import type { SurveyRule } from '@/lib/supabase/survey-rules-types'
import type { StudyFlowQuestion } from '@veritio/study-types/study-flow-types'
import { useStudyFlowPlayerStore } from './index'

const question = (id: string, custom_section_id: string | null = null) =>
  ({ id, study_id: 's', section: 'survey', custom_section_id, question_type: 'single_line_text', question_text: id, position: 0, config: {} }) as unknown as StudyFlowQuestion

/** "Do you have a car?" hides the questions about the car when someone says no. */
const noCar = {
  id: 'rule', study_id: 's', name: 'No car', position: 0, is_enabled: true, trigger_type: 'on_answer', trigger_config: {},
  conditions: { groups: [{ id: 'g', matchAll: true, conditions: [{ id: 'c', source: { type: 'question', questionId: 'has_car' }, operator: 'equals', values: ['no'] }] }] },
  action_type: 'hide_custom_section', action_config: { sectionId: 'car' },
} as unknown as SurveyRule

const store = () => useStudyFlowPlayerStore.getState()
const visible = () => store().getVisibleQuestions().map(({ id }) => id)

const start = (settings = createStudyFlowSettings()) => store().initialize({
  studyId: 's', participantId: 'p', studyType: 'survey', settings,
  screeningQuestions: [], preStudyQuestions: [], postStudyQuestions: [],
  surveyQuestions: [question('has_car'), question('car_brand', 'car'), question('age')],
  initialRules: [noCar],
})

describe('coming back to a study', () => {
  beforeEach(() => {
    store().reset()
    start()
  })

  it('goes on at the same question with the same answers', () => {
    store().restoreFromSaved('survey', 2, [{ questionId: 'has_car', value: 'yes' }, { questionId: 'car_brand', value: 'Tata' }])

    expect(store().currentStep).toBe('survey')
    expect(store().getCurrentQuestion()?.id).toBe('age')
    expect(store().getResponse('car_brand')).toBe('Tata')
  })

  it('keeps hidden what an earlier answer has hidden', () => {
    store().restoreFromSaved('survey', 1, [{ questionId: 'has_car', value: 'no' }])

    expect(visible()).toEqual(['has_car', 'age'])
    expect(store().getCurrentQuestion()?.id).toBe('age')
  })

  it('shows the answered questions and the next one when a survey shows them one after the other', () => {
    start({ ...createStudyFlowSettings(), pagination: { mode: 'progressive' } })
    store().initializeProgressiveReveal()
    store().restoreFromSaved('survey', 0, [{ questionId: 'has_car', value: 'yes' }, { questionId: 'car_brand', value: 'Tata' }])

    expect([...store().revealedQuestionIds]).toEqual(['has_car', 'car_brand', 'age'])
    expect(store().activeQuestionId).toBe('age')
  })

  it('keeps what people told about themselves, because it is only sent at the end', () => {
    store().restoreFromSaved('survey', 0, [], { firstName: 'Asha', email: 'asha@example.test' })
    expect(store().participantDemographicData).toEqual({ firstName: 'Asha', email: 'asha@example.test' })
  })
})
