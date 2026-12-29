import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@veritio/study-types'
import { withoutPrivateNotes } from '../../lib/ai-interview/private-notes'
import { getMotiaSupabaseClient } from '../../lib/supabase/motia-client'
import { assignVariant, getABTestsForStudy } from '../ab-test-service'
import { sanitizeLiveWebsiteTasks } from '../snippet/sanitize-task-instructions'
import { getInterviewSummary } from '../ai-interview/guide'
import type { StudyForParticipation, StudyPasswordRequired, ServiceResult, StudyStatusForError } from './types'
import { getStudyStatusErrorMessage } from './types'

type SupabaseClientType = SupabaseClient<Database>

export interface StudyAccessFailureContext {
  studyId: string
  title: string
  branding: StudyForParticipation['branding']
}

type StudyAccessResult = ServiceResult<StudyForParticipation | StudyPasswordRequired> & {
  /**
   * Safe participant-facing appearance data for states that intentionally do
   * not return the full study payload (closed, paused, or a bad password).
   */
  failureContext?: StudyAccessFailureContext
}

export async function getStudyByShareCode(
  supabase: SupabaseClientType,
  shareCodeOrSlug: string,
  password?: string,
  preview?: boolean
): Promise<StudyAccessResult> {
  // One lookup fetches every study column the participant payload needs plus
  // the gating fields (status/password). This used to be two round trips: a
  // narrow lookup, then a second query that re-read the same row by id.
  // SECURITY: `password` is selected for the gate below and MUST be stripped
  // before the study is returned — the payload is serialized into the SSR HTML.
  const { data: studyBasic, error: basicError } = await supabase
    .from('studies')
    .select(
      `
      id,
      title,
      description,
      purpose,
      participant_requirements,
      study_type,
      status,
      settings,
      welcome_message,
      thank_you_message,
      branding,
      language,
      response_prevention_settings,
      session_recording_settings,
      user_id,
      password
    `.replace(/\s+/g, '')
    )
    .or(`share_code.eq.${shareCodeOrSlug},url_slug.eq.${shareCodeOrSlug}`)
    .single<Record<string, any>>()

  if (basicError || !studyBasic) {
    return { data: null, error: new Error('Study not found') }
  }

  if (!preview && studyBasic.status !== 'active') {
    const errorMessage = getStudyStatusErrorMessage(studyBasic.status as StudyStatusForError)
    return {
      data: null,
      error: new Error(errorMessage),
      failureContext: {
        studyId: studyBasic.id,
        title: studyBasic.title,
        branding: studyBasic.branding || {},
      },
    }
  }

  if (studyBasic.password) {
    if (!password) {
      return {
        data: {
          password_required: true,
          study_id: studyBasic.id,
          title: studyBasic.title,
          branding: studyBasic.branding || {},
          language: studyBasic.language ?? null,
        } as StudyPasswordRequired,
        error: null,
      }
    }
    if (password !== studyBasic.password) {
      return {
        data: null,
        error: new Error('Incorrect password'),
        failureContext: {
          studyId: studyBasic.id,
          title: studyBasic.title,
          branding: studyBasic.branding || {},
        },
      }
    }
  }

  const studyType = studyBasic.study_type as 'card_sort' | 'tree_test' | 'survey' | 'prototype_test' | 'first_click' | 'first_impression' | 'live_website_test' | 'ai_interview'

  // Only the length and the language. The guide itself never leaves the server.
  const interview = studyType === 'ai_interview'
    ? await getInterviewSummary(supabase, { id: studyBasic.id, ownerId: studyBasic.user_id }, preview)
    : null
  if (studyType === 'ai_interview' && !interview) {
    return {
      data: null,
      // To participants it is paused. Whoever tries it out has to know why it does not open.
      error: new Error(
        preview ? 'The account that owns this study needs access to AI interviews first.' : getStudyStatusErrorMessage('paused')
      ),
      failureContext: {
        studyId: studyBasic.id,
        title: studyBasic.title,
        branding: studyBasic.branding || {},
      },
    }
  }

  // These came back as nested selects (`cards(*)`, `tree_nodes(*)`, …) on the
  // removed second studies query. They are plain study_id lookups, so they now
  // join the single parallel batch below. Left unordered to match the previous
  // nested-select behavior exactly.
  const emptyResult = Promise.resolve({ data: null, error: null })

  const cardsPromise = studyType === 'card_sort'
    ? supabase.from('cards').select('*').eq('study_id', studyBasic.id)
    : emptyResult

  const categoriesPromise = studyType === 'card_sort'
    ? supabase.from('categories').select('*').eq('study_id', studyBasic.id)
    : emptyResult

  const treeNodesPromise = studyType === 'tree_test'
    ? supabase.from('tree_nodes').select('*').eq('study_id', studyBasic.id)
    : emptyResult

  const treeTasksPromise = studyType === 'tree_test'
    ? supabase.from('tasks').select('*').eq('study_id', studyBasic.id)
    : emptyResult

  const questionFields = `
    id,
    section,
    position,
    question_type,
    question_text,
    question_text_html,
    description,
    is_required,
    config,
    display_logic,
    branching_logic,
    custom_section_id
  `.replace(/\s+/g, '')

  const rulesPromise = studyType === 'survey'
    ? supabase
        .from('survey_rules')
        .select('id, name, trigger_type, trigger_config, conditions, action_type, action_config, is_enabled, position')
        .eq('study_id', studyBasic.id)
        .eq('is_enabled', true)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  const customSectionsPromise = studyType === 'survey'
    ? supabase
        .from('survey_custom_sections')
        .select('id, position')
        .eq('study_id', studyBasic.id)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  const prototypePromise = studyType === 'prototype_test'
    ? supabase
        .from('prototype_test_prototypes')
        .select('*')
        .eq('study_id', studyBasic.id)
        .maybeSingle()
    : Promise.resolve({ data: null, error: null })

  const prototypeFramesPromise = studyType === 'prototype_test'
    ? supabase
        .from('prototype_test_frames')
        .select('*')
        .eq('study_id', studyBasic.id)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  const prototypeTasksPromise = studyType === 'prototype_test'
    ? supabase
        .from('prototype_test_tasks')
        .select('*')
        .eq('study_id', studyBasic.id)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  const prototypeComponentInstancesPromise = studyType === 'prototype_test'
    ? (supabase as any)
        .from('prototype_test_component_instances')
        .select('instance_id, frame_node_id, relative_x, relative_y, width, height')
        .eq('study_id', studyBasic.id)
    : Promise.resolve({ data: null, error: null })

  const firstClickTasksPromise = studyType === 'first_click'
    ? supabase
        .from('first_click_tasks')
        .select(`
          *,
          image:first_click_images!first_click_images_task_id_fkey(*),
          aois:first_click_aois(*)
        `)
        .eq('study_id', studyBasic.id)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  const firstImpressionDesignsPromise = studyType === 'first_impression'
    ? (supabase as any)
        .from('first_impression_designs')
        .select('*')
        .eq('study_id', studyBasic.id)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  const liveWebsiteTasksPromise = studyType === 'live_website_test'
    ? (supabase as any)
        .from('live_website_tasks')
        .select('*')
        .eq('study_id', studyBasic.id)
        .order('order_position')
    : Promise.resolve({ data: null, error: null })

  const liveWebsiteVariantsPromise = studyType === 'live_website_test'
    ? (supabase as any)
        .from('live_website_variants')
        .select('id, name, url, weight, position')
        .eq('study_id', studyBasic.id)
        .order('position')
    : Promise.resolve({ data: null, error: null })

  // Use service role client to bypass RLS for incentive config
  const incentiveConfigPromise = (async () => {
    try {
      const adminClient = getMotiaSupabaseClient()
      return await (adminClient as any)
        .from('study_incentive_configs')
        .select('enabled, amount, currency, incentive_type, description')
        .eq('study_id', studyBasic.id)
        .maybeSingle()
    } catch {
        return { data: null, error: null }
    }
  })()

  const [flowQuestionsResult, abTestsResult, rulesResult, customSectionsResult, prototypeResult, prototypeFramesResult, prototypeTasksResult, prototypeComponentInstancesResult, firstClickTasksResult, firstImpressionDesignsResult, liveWebsiteTasksResult, incentiveConfigResult, liveWebsiteVariantsResult, cardsResult, categoriesResult, treeNodesResult, treeTasksResult] = await Promise.all([
    supabase
      .from('study_flow_questions')
      .select(questionFields)
      .eq('study_id', studyBasic.id)
      .order('section')
      .order('position'),
    getABTestsForStudy(supabase, studyBasic.id),
    rulesPromise,
    customSectionsPromise,
    prototypePromise,
    prototypeFramesPromise,
    prototypeTasksPromise,
    prototypeComponentInstancesPromise,
    firstClickTasksPromise,
    firstImpressionDesignsPromise,
    liveWebsiteTasksPromise,
    incentiveConfigPromise,
    liveWebsiteVariantsPromise,
    cardsPromise,
    categoriesPromise,
    treeNodesPromise,
    treeTasksPromise,
  ])

  const liveWebsiteTasks = sanitizeLiveWebsiteTasks(liveWebsiteTasksResult.data || [])

  // SECURITY: drop `password` and the owner — everything below is serialized to the client.
  const { password: _studyPassword, user_id: _ownerId, ...studyColumns } = studyBasic
  const study = {
    ...withoutPrivateNotes({ ...studyColumns, study_type: studyType }),
    ...(interview && { interview }),
    cards: cardsResult.data || [],
    categories: categoriesResult.data || [],
    tree_nodes: treeNodesResult.data || [],
    tasks: treeTasksResult.data || [],
  } as any
  const allQuestions = (flowQuestionsResult.data || []) as any[]
  const surveyRules = (rulesResult.data || []) as any[]
  const customSections = (customSectionsResult.data || []) as Array<{ id: string; position: number }>
  const incentiveConfig = incentiveConfigResult.data as any

  const screeningQuestions = allQuestions.filter(q => q.section === 'screening')
  const preStudyQuestions = allQuestions.filter(q => q.section === 'pre_study')
  const postStudyQuestions = allQuestions.filter(q => q.section === 'post_study')

  const surveyQuestionsUnsorted = allQuestions.filter(q => q.section === 'survey')
  const sectionPositionMap = new Map(customSections.map(s => [s.id, s.position]))

  const surveyQuestions = surveyQuestionsUnsorted.sort((a: any, b: any) => {
    if (!a.custom_section_id && b.custom_section_id) return -1
    if (a.custom_section_id && !b.custom_section_id) return 1

    if (a.custom_section_id && b.custom_section_id) {
      const sectionPosA = sectionPositionMap.get(a.custom_section_id) ?? Infinity
      const sectionPosB = sectionPositionMap.get(b.custom_section_id) ?? Infinity
      if (sectionPosA !== sectionPosB) {
        return sectionPosA - sectionPosB
      }
    }

    return a.position - b.position
  })

  const { data: abTests } = abTestsResult
  const enabledAbTests = abTests.filter(test => test.is_enabled)

  if (enabledAbTests.length > 0) {
    const previewParticipantId = preview
      ? `preview-${Date.now()}-${Math.random().toString(36).slice(2)}`
      : 'preview-default'

    const applyAbTestToQuestions = (questions: typeof allQuestions) => {
      return questions.map((question: any) => {
        const abTest = enabledAbTests.find(test => test.entity_id === question.id)
        if (!abTest) return question

        const variant = assignVariant(previewParticipantId, abTest.id, abTest.split_percentage)
        const variantContent = variant === 'A' ? abTest.variant_a_content : abTest.variant_b_content
        const content = variantContent as unknown as Record<string, unknown> | null
        if (!content) return question

        return {
          ...question,
          question_text: content.question_text !== undefined ? content.question_text : question.question_text,
          question_text_html: content.question_text_html !== undefined ? content.question_text_html : question.question_text_html,
          description: content.description !== undefined ? content.description : question.description,
          config: content.options !== undefined
            ? { ...question.config, options: content.options }
            : question.config,
          _ab_test_variant: variant,
          _ab_test_id: abTest.id,
        }
      })
    }

    return {
      data: {
        ...study,
        branding: study.branding || {},
        language: study.language || 'en-US',
        cards: study.cards || [],
        categories: study.categories || [],
        tree_nodes: study.tree_nodes || [],
        tasks: study.tasks || [],
        screening_questions: applyAbTestToQuestions(screeningQuestions),
        pre_study_questions: applyAbTestToQuestions(preStudyQuestions),
        post_study_questions: applyAbTestToQuestions(postStudyQuestions),
        survey_questions: applyAbTestToQuestions(surveyQuestions),
        survey_rules: studyType === 'survey' ? surveyRules : undefined,
        prototype_test_prototype: studyType === 'prototype_test' ? prototypeResult.data : undefined,
        prototype_test_frames: studyType === 'prototype_test' ? (prototypeFramesResult.data || []) : undefined,
        prototype_test_tasks: studyType === 'prototype_test' ? (prototypeTasksResult.data || []) : undefined,
        prototype_test_component_instances: studyType === 'prototype_test' ? (prototypeComponentInstancesResult.data || []) : undefined,
        first_click_tasks: studyType === 'first_click' ? normalizeFirstClickTasks(firstClickTasksResult.data) : undefined,
        first_impression_designs: studyType === 'first_impression' ? (firstImpressionDesignsResult.data || []) : undefined,
        live_website_tasks: studyType === 'live_website_test' ? liveWebsiteTasks : undefined,
        live_website_variants: studyType === 'live_website_test' ? (liveWebsiteVariantsResult.data || []) : undefined,
        incentive_config: incentiveConfig || undefined,
      } as StudyForParticipation,
      error: null,
    }
  }

  return {
    data: {
      ...study,
      branding: study.branding || {},
      language: study.language || 'en-US',
      cards: study.cards || [],
      categories: study.categories || [],
      tree_nodes: study.tree_nodes || [],
      tasks: study.tasks || [],
      screening_questions: screeningQuestions,
      pre_study_questions: preStudyQuestions,
      post_study_questions: postStudyQuestions,
      survey_questions: surveyQuestions,
      survey_rules: studyType === 'survey' ? surveyRules : undefined,
      prototype_test_prototype: studyType === 'prototype_test' ? prototypeResult.data : undefined,
      prototype_test_frames: studyType === 'prototype_test' ? (prototypeFramesResult.data || []) : undefined,
      prototype_test_tasks: studyType === 'prototype_test' ? (prototypeTasksResult.data || []) : undefined,
      prototype_test_component_instances: studyType === 'prototype_test' ? (prototypeComponentInstancesResult.data || []) : undefined,
      first_click_tasks: studyType === 'first_click' ? normalizeFirstClickTasks(firstClickTasksResult.data) : undefined,
      first_impression_designs: studyType === 'first_impression' ? (firstImpressionDesignsResult.data || []) : undefined,
      live_website_tasks: studyType === 'live_website_test' ? liveWebsiteTasks : undefined,
      live_website_variants: studyType === 'live_website_test' ? (liveWebsiteVariantsResult.data || []) : undefined,
      incentive_config: incentiveConfig || undefined,
    } as StudyForParticipation,
    error: null,
  }
}

function normalizeFirstClickTasks(tasks: any[] | null): any[] {
  if (!tasks) return []
  return tasks.map(task => ({
    ...task,
    image: Array.isArray(task.image) ? task.image[0] ?? null : task.image ?? null,
    aois: Array.isArray(task.aois) ? task.aois : [],
  }))
}
