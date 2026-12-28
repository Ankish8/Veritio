import { describe, expect, it } from 'vitest'
import { computeLiveWebsiteMetrics } from './live-website-overview'
import {
  buildPublicResultsPayload,
  publicStudySettings,
  resolveSharedSections,
  type SharedSections,
} from './public-results-payload'

const STUDY_TYPES = [
  'card_sort',
  'tree_test',
  'survey',
  'prototype_test',
  'first_click',
  'first_impression',
  'live_website_test',
]

const share = (...sections: Array<keyof SharedSections>) =>
  resolveSharedSections(Object.fromEntries(sections.map((section) => [section, true])))

const EVERYTHING = share('overview', 'participants', 'analysis', 'questionnaire', 'aiInsights', 'recordings')

const participant = {
  id: 'person-1',
  study_id: 'study-1',
  status: 'completed',
  started_at: '2026-12-28T10:00:00.000Z',
  completed_at: '2026-12-28T10:05:00.000Z',
  screening_result: 'screened-in',
  identifier_type: 'email',
  identifier_value: 'asha-identifier',
  url_tags: { ref: 'asha-tag' },
  city: 'Pune',
  region: 'Maharashtra',
  country: 'India',
  metadata: {
    browserData: {
      deviceType: 'mobile',
      browser: 'Chrome',
      operatingSystem: 'Android',
      timeZone: 'Asia/Kolkata',
      screenResolution: '390x844',
      geoLocation: { country: 'India', region: 'Maharashtra', countryCode: 'code-IN' },
    },
    demographic_data: { firstName: 'Asha', email: 'asha@example.com', employeeNumber: 'E-1042' },
    saved_progress: { draft: 'half-finished answer' },
  },
}

/** Results with every table filled in, the way the loaders return them. */
function results(overrides: Record<string, unknown> = {}) {
  return {
    study: { id: 'study-1', title: 'Checkout', settings: { mode: 'open', internalNote: 'do not share' } },
    participants: [participant],
    stats: { totalParticipants: 1 },
    flowQuestions: [
      { id: 'screener', section: 'screening', position: 0, question_text: 'screener question' },
      { id: 'main', section: 'survey', position: 1, question_text: 'survey question' },
    ],
    flowResponses: [
      { id: 'a1', participant_id: 'person-1', question_id: 'screener', response_value: 'screener answer' },
      { id: 'a2', participant_id: 'person-1', question_id: 'main', response_value: 'survey answer' },
    ],
    responses: [
      {
        id: 'r1',
        participant_id: 'person-1',
        task_id: 'task-1',
        status: 'completed',
        completion_method: 'auto_url',
        duration_ms: 42_000,
        path_taken: ['raw path'],
        open_ended_feedback: 'raw feedback',
        response_value: 'raw design answer',
        added_later: 'new column',
      },
    ],
    postTaskResponses: [{ id: 'pt1', participant_id: 'person-1', value: 'raw post-task answer' }],
    tasks: [{ id: 'task-1', title: 'Buy a phone', success_criteria_type: 'url_match', time_limit_seconds: 60 }],
    events: [
      {
        id: 'e1',
        participant_id: 'person-1',
        session_id: 'session-1',
        task_id: 'task-1',
        event_type: 'page_view',
        page_url: 'https://shop.example/cart?email=asha',
        timestamp: '2026-12-28T10:01:00.000Z',
        metadata: { typed: 'raw event detail', scrollPercentage: 80 },
      },
      {
        id: 'e2',
        participant_id: 'person-1',
        session_id: 'session-1',
        task_id: 'task-1',
        event_type: 'page_view',
        page_url: 'https://shop.example/pay',
        timestamp: '2026-12-28T10:02:00.000Z',
        metadata: null,
      },
    ],
    metrics: {
      totalParticipants: 1,
      taskMetrics: [{ taskId: 'task-1', lastPageUrls: [{ pageUrl: 'https://shop.example/pay' }] }],
      designMetrics: [{ designId: 'd1', questionMetrics: [{ responseCount: 1, sampleResponses: ['raw sample'], optionCounts: [{ option: 'raw typed option', count: 1 }] }] }],
    },
    variants: [],
    participantVariants: [],
    recordings: [{ id: 'rec-1', participant_id: 'person-1', status: 'ready', playback_url: 'signed-video-url' }],
    insightsReport: { id: 'report-1', report_data: { summary: 'AI summary' }, file_path: 'private/report.pdf' },
    table_added_later: [{ value: 'new table' }],
    ...overrides,
  }
}

const sent = (studyType: string, shared: SharedSections, data = results()) =>
  JSON.stringify(buildPublicResultsPayload(studyType, shared, data))

describe('what a shared results link sends', () => {
  it.each(STUDY_TYPES)('sends totals but nobody\'s details or answers for a %s overview', (studyType) => {
    const payload = sent(studyType, share('overview'))

    expect(payload).toContain('"deviceType":"mobile"')
    for (const secret of ['asha', 'Asha', 'Asia/Kolkata', 'Pune', 'E-1042', 'code-IN', 'half-finished', 'answer', 'raw ', 'shop.example', 'signed-video-url', 'AI summary', 'private/report.pdf']) {
      expect(payload).not.toContain(secret)
    }
  })

  it.each(STUDY_TYPES)('never sends drafts, setup notes or fields no screen uses for a %s', (studyType) => {
    const payload = sent(studyType, EVERYTHING)

    for (const secret of ['half-finished', 'code-IN', 'E-1042', 'do not share', 'new column', 'new table', 'private/report.pdf', 'raw sample', 'raw typed option']) {
      expect(payload).not.toContain(secret)
    }
  })

  it('sends nothing at all when nothing is shared', () => {
    for (const studyType of STUDY_TYPES) {
      // Study settings and variant names only label the page.
      const {
        study: _study,
        variants: _variants,
        participantVariants: _participantVariants,
        ...rest
      } = buildPublicResultsPayload(studyType, share(), results())
      expect(rest).toEqual({ flowQuestions: [], flowResponses: [] })
    }
  })

  it('says who gave an answer only when Participants is shared too', () => {
    const identity = ['Asha', 'asha@example.com', 'asha-identifier', 'asha-tag']

    for (const [studyType, section] of [
      ['survey', 'analysis'],
      ['survey', 'questionnaire'],
      ['card_sort', 'questionnaire'],
      ['live_website_test', 'questionnaire'],
    ] as const) {
      const without = sent(studyType, share(section))
      const withParticipants = sent(studyType, share(section, 'participants'))
      for (const detail of identity) {
        expect(without).not.toContain(detail)
        expect(withParticipants).toContain(detail)
      }
    }
  })

  it('sends the place, time zone and screen that only the website participant panel shows', () => {
    for (const detail of ['Pune', 'Asia/Kolkata', '390x844']) {
      expect(sent('live_website_test', share('participants'))).toContain(detail)
      expect(sent('live_website_test', share('overview', 'analysis', 'questionnaire'))).not.toContain(detail)
      expect(sent('survey', EVERYTHING)).not.toContain(detail)
    }
  })

  it('keeps names back when no screen would show them', () => {
    expect(sent('tree_test', share('overview', 'participants', 'analysis'))).not.toContain('Asha')
    expect(sent('survey', share('overview', 'participants'))).not.toContain('Asha')
  })

  it('finds names in the older metadata layout', () => {
    const older = results({ participants: [{ ...participant, metadata: { firstName: 'Asha', saved_progress: 'draft' } }] })

    expect(sent('survey', share('analysis', 'participants'), older)).toContain('Asha')
    expect(sent('survey', share('analysis'), older)).not.toContain('Asha')
    expect(sent('survey', share('analysis', 'participants'), older)).not.toContain('draft')
  })

  it('splits a survey into its own questions and the questionnaire around it', () => {
    const analysis = sent('survey', share('analysis'))
    expect(analysis).toContain('survey answer')
    expect(analysis).not.toContain('screener')

    const questionnaire = sent('survey', share('questionnaire'))
    expect(questionnaire).toContain('screener answer')
    expect(questionnaire).not.toContain('survey question')

    // Only what the answer counts need.
    const overview = buildPublicResultsPayload('survey', share('overview'), results())
    expect(overview.flowResponses).toEqual([{ question_id: 'main' }])
  })

  it('sends recordings only when they are switched on', () => {
    expect(sent('live_website_test', share('overview', 'participants', 'analysis'))).not.toContain('signed-video-url')
    expect(sent('live_website_test', share('recordings'))).toContain('signed-video-url')
  })

  it('sends page addresses only with Analysis', () => {
    const participants = buildPublicResultsPayload('live_website_test', share('participants'), results())
    expect(participants.events).toEqual([
      { participant_id: 'person-1', event_type: 'page_view', page_url: 'page-1', metadata: { scrollPercentage: 80 } },
      { participant_id: 'person-1', event_type: 'page_view', page_url: 'page-2' },
    ])
    expect(sent('live_website_test', share('analysis'))).toContain('https://shop.example/cart?email=asha')
  })

  it('still lets the browser work out the overview for one variant', () => {
    const data = results({ variants: [{ id: 'v1', name: 'Blue button' }] })
    const payload = buildPublicResultsPayload('live_website_test', share('overview'), data) as any
    const totals = (from: any) => {
      const metrics = computeLiveWebsiteMetrics(from.tasks, from.responses, from.events, from.participants)
      return { ...metrics, taskMetrics: metrics.taskMetrics.map((task) => ({ ...task, lastPageUrls: [] })) }
    }

    expect(totals(payload)).toEqual(totals(data))
    expect(totals(payload).avgPagesPerTask).toBe(2)
    expect(JSON.stringify(payload)).not.toContain('shop.example')
  })

  it('leaves the loaded results as they were', () => {
    const data = results()
    const before = structuredClone(data)

    buildPublicResultsPayload('live_website_test', EVERYTHING, data)

    expect(data).toEqual(before)
  })
})

describe('resolveSharedSections', () => {
  it('treats anything a link does not mention as not shared', () => {
    expect(resolveSharedSections({ overview: true, analysis: true })).toEqual({
      overview: true,
      participants: false,
      analysis: true,
      questionnaire: false,
      aiInsights: false,
      recordings: false,
    })
    expect(Object.values(resolveSharedSections(undefined))).not.toContain(true)
  })
})

describe('publicStudySettings', () => {
  it('keeps only what the page reads', () => {
    expect(
      publicStudySettings({ mode: 'snippet', eyeTracking: { enabled: true, apiKey: 'k' }, password: 'p' })
    ).toEqual({ mode: 'snippet', eyeTracking: { enabled: true } })
    expect(publicStudySettings(null)).toEqual({})
  })
})
