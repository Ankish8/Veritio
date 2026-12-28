/**
 * Decides what a shared results link sends to the visitor's browser.
 *
 * Shared pages draw their charts in the browser, so whatever is sent there can
 * be read, shown or not. Each section lists the fields its screens use, and
 * only those are sent. A new column or table stays on the server until someone
 * adds it here.
 */

type Row = Record<string, unknown>

/** What the owner of a study can switch on for its shared results link. */
export interface SharedSections {
  overview: boolean
  participants: boolean
  analysis: boolean
  questionnaire: boolean
  aiInsights: boolean
  recordings: boolean
}

/** Links saved before a section existed have no entry for it: not shared. */
export function resolveSharedSections(
  shared: Partial<Record<keyof SharedSections, unknown>> | null | undefined
): SharedSections {
  return {
    overview: shared?.overview === true,
    participants: shared?.participants === true,
    analysis: shared?.analysis === true,
    questionnaire: shared?.questionnaire === true,
    aiInsights: shared?.aiInsights === true,
    recordings: shared?.recordings === true,
  }
}

/**
 * Rows to send by table, with the fields to keep. Dots reach into nested
 * values. `WHOLE` keeps a value the server computed as it is.
 */
type Needs = Record<string, readonly string[] | typeof WHOLE>
const WHOLE = '*'

/** Enough to count people and number them: "Participant 3". */
const PARTICIPANT_BASICS = ['id', 'status', 'started_at', 'completed_at']

/** For the device and country charts. */
const PARTICIPANT_DEVICE = [
  'country',
  'region',
  'metadata.browserData.deviceType',
  'metadata.browserData.browser',
  'metadata.browserData.operatingSystem',
  'metadata.browserData.geoLocation.country',
  'metadata.browserData.geoLocation.region',
]

const DEMOGRAPHIC_FIELDS = [
  'email',
  'firstName',
  'lastName',
  'gender',
  'ageRange',
  'maritalStatus',
  'householdSize',
  'location.city',
  'location.state',
  'location.country',
  'employmentStatus',
  'jobTitle',
  'industry',
  'companySize',
  'yearsOfExperience',
  'department',
  'primaryDevice',
  'operatingSystem',
  'browserPreference',
  'techProficiency',
  'educationLevel',
  'occupationType',
  'locationType',
]

/** Who someone is. Only sent when Participants is shared. */
const PARTICIPANT_IDENTITY = [
  'identifier_value',
  'url_tags',
  ...DEMOGRAPHIC_FIELDS.map((field) => `metadata.demographic_data.${field}`),
  // Older participants have the same fields directly in metadata.
  ...DEMOGRAPHIC_FIELDS.map((field) => `metadata.${field}`),
]

const QUESTION = [
  'id',
  'section',
  'custom_section_id',
  'position',
  'question_type',
  'question_text',
  'description',
  'is_required',
  'config',
]
const COUNTED_QUESTION = ['id', 'section', 'position', 'question_type', 'question_text']
const ANSWER = ['id', 'participant_id', 'question_id', 'response_value', 'response_time_ms', 'created_at']

const TREE_NODE = ['id', 'label', 'parent_id', 'path', 'position']

const WEBSITE_TASK = [
  'id',
  'title',
  'instructions',
  'target_url',
  'success_url',
  'success_criteria_type',
  'success_path',
  'time_limit_seconds',
  'order_position',
  'post_task_questions',
]
const WEBSITE_RESPONSE = [
  'id',
  'participant_id',
  'task_id',
  'status',
  'self_reported_success',
  'started_at',
  'completed_at',
  'duration_ms',
  'seq_rating',
  'open_ended_feedback',
  'completion_method',
  'variant_id',
  'created_at',
]
const WEBSITE_POST_TASK_ANSWER = [
  'id',
  'response_id',
  'participant_id',
  'task_id',
  'question_id',
  'value',
  'created_at',
]
/** The filter bar for A/B variants sits above every tab. */
const WEBSITE_VARIANTS: Needs = {
  variants: ['id', 'name'],
  participantVariants: ['participant_id', 'variant_id'],
}

const RECORDING = [
  'id',
  'participant_id',
  'scope',
  'task_attempt_id',
  'capture_mode',
  'duration_ms',
  'file_size_bytes',
  'status',
  'started_at',
  'completed_at',
  'created_at',
  'has_transcript',
  'transcript_status',
  'transcript_word_count',
  'playback_url',
]

const STUDY_SETTINGS = [
  'mode',
  'createdFromUseCase',
  'eyeTracking.enabled',
  'defaultTimeLimitSeconds',
  'recordScreen',
  'recordWebcam',
]

/** Surveys are missing here: their questions are split by section below. */
const OVERVIEW: Record<string, Needs> = {
  card_sort: {
    cards: ['id', 'label'],
    responses: ['id', 'participant_id', 'card_placements', 'custom_categories', 'total_time_ms'],
    standardizations: ['standardized_name', 'original_names', 'agreement_score'],
  },
  tree_test: {
    metrics: WHOLE,
    nodes: TREE_NODE,
    responses: ['id', 'participant_id', 'total_time_ms'],
  },
  prototype_test: {
    metrics: WHOLE,
    taskMetrics: WHOLE,
  },
  first_click: {
    metrics: WHOLE,
    responses: ['id', 'participant_id', 'time_to_click_ms', 'is_skipped'],
  },
  first_impression: {
    metrics: WHOLE,
    designs: ['id', 'is_practice'],
    sessions: ['id', 'total_time_ms'],
    exposures: ['id', 'design_id'],
    responses: ['id'],
  },
  live_website_test: {
    metrics: WHOLE,
  },
}

const ANALYSIS: Record<string, Needs> = {
  card_sort: {
    cards: ['id', 'label', 'description', 'image', 'position'],
    categories: ['id', 'label', 'description', 'min_cards', 'max_cards', 'position'],
    responses: [
      'id',
      'participant_id',
      'card_placements',
      'category_assignments',
      'custom_categories',
      'total_time_ms',
      'card_movement_percentage',
      'standardized_placements',
    ],
    standardizations: ['id', 'standardized_name', 'original_names', 'agreement_score'],
    analysis: WHOLE,
  },
  tree_test: {
    metrics: WHOLE,
    tasks: ['id', 'question', 'position', 'correct_node_id', 'correct_node_ids'],
    nodes: TREE_NODE,
    responses: [
      'id',
      'participant_id',
      'task_id',
      'path_taken',
      'selected_node_id',
      'is_correct',
      'is_direct',
      'is_skipped',
      'backtrack_count',
      'total_time_ms',
      'time_to_first_click_ms',
    ],
  },
  prototype_test: {
    taskMetrics: WHOLE,
  },
  first_click: {
    metrics: WHOLE,
  },
  first_impression: {
    designs: ['id', 'name', 'image_url', 'is_practice'],
    sessions: ['id'],
    exposures: ['id', 'design_id', 'session_id'],
  },
  live_website_test: {
    metrics: WHOLE,
    tasks: WEBSITE_TASK,
    responses: WEBSITE_RESPONSE,
    postTaskResponses: WEBSITE_POST_TASK_ANSWER,
    // Click maps use the address to tell which variant a page belongs to.
    variants: ['url'],
    events: [
      'id',
      'participant_id',
      'session_id',
      'task_id',
      'event_type',
      'element_selector',
      'coordinates',
      'viewport_size',
      'page_url',
      'timestamp',
      'metadata',
    ],
    screenshots: [
      'id',
      'page_url',
      'screenshot_path',
      'snapshot_path',
      'viewport_width',
      'viewport_height',
      'page_width',
      'page_height',
      'captured_at',
    ],
  },
}

/** Only website tests have a Participants tab. */
const WEBSITE_PARTICIPANTS: Needs = {
  participants: [
    ...PARTICIPANT_IDENTITY,
    ...PARTICIPANT_DEVICE,
    'city',
    'metadata.browserData.timeZone',
    'metadata.browserData.screenResolution',
  ],
  tasks: WEBSITE_TASK,
  responses: [...WEBSITE_RESPONSE, 'recording_id'],
  postTaskResponses: WEBSITE_POST_TASK_ANSWER,
  events: ['participant_id', 'event_type', 'page_url', 'metadata.scrollPercentage'],
}

/** Picking a variant recalculates the overview in the browser. */
const WEBSITE_OVERVIEW_BY_VARIANT: Needs = {
  tasks: ['id', 'title', 'success_criteria_type', 'time_limit_seconds'],
  responses: ['participant_id', 'task_id', 'status', 'completion_method', 'duration_ms'],
  events: ['participant_id', 'session_id', 'task_id', 'event_type', 'page_url', 'timestamp'],
}

/**
 * Text answers open a panel about the person who gave them. Without
 * Participants that panel still opens, but only says "Participant 3".
 */
function showsTextAnswers(studyType: string, shared: SharedSections): boolean {
  return shared.questionnaire || (studyType === 'survey' && shared.analysis)
}

function collectNeeds(studyType: string, shared: SharedSections, results: Row): Needs[] {
  const isWebsite = studyType === 'live_website_test'
  const hasParticipantsTab = shared.participants && isWebsite
  const needs: Needs[] = []

  if (
    shared.overview ||
    shared.analysis ||
    shared.questionnaire ||
    shared.recordings ||
    hasParticipantsTab
  ) {
    needs.push({ participants: PARTICIPANT_BASICS })
  }
  if (shared.overview) {
    needs.push({ participants: PARTICIPANT_DEVICE }, OVERVIEW[studyType] ?? {})
    if (isWebsite && rows(results.variants).length > 0) needs.push(WEBSITE_OVERVIEW_BY_VARIANT)
  }
  if (shared.analysis) needs.push(ANALYSIS[studyType] ?? {})
  if (hasParticipantsTab) needs.push(WEBSITE_PARTICIPANTS)
  if (shared.participants && showsTextAnswers(studyType, shared)) {
    needs.push({ participants: PARTICIPANT_IDENTITY })
  }
  if (isWebsite) {
    needs.push(WEBSITE_VARIANTS)
    if (shared.recordings) needs.push({ recordings: RECORDING })
  }

  return needs
}

/**
 * The part of a study's results that its shared link may send out.
 *
 * Call this last, once excluded participants are gone and totals are counted.
 */
export function buildPublicResultsPayload(
  studyType: string,
  shared: SharedSections,
  results: Row
): Row {
  const payload: Row = { study: { settings: publicStudySettings((results.study as Row)?.settings) } }

  for (const [table, fields] of Object.entries(mergeNeeds(collectNeeds(studyType, shared, results)))) {
    if (results[table] === undefined) continue
    payload[table] = fields === WHOLE ? results[table] : pickFromRows(results[table], fields)
  }

  Object.assign(payload, pickQuestionsAndAnswers(studyType, shared, results))
  if (payload.metrics) payload.metrics = withoutRawValues(payload.metrics)
  if (payload.events && !shared.analysis) payload.events = withoutPageAddresses(rows(payload.events))
  if (shared.aiInsights && results.insightsReport) {
    const { id, report_data, file_path } = results.insightsReport as Row
    // The page only checks that a file exists. Its location stays here.
    payload.insightsReport = { id, report_data, file_path: Boolean(file_path) }
  }

  return payload
}

/** Settings the shared page reads. The rest is how the study is set up. */
export function publicStudySettings(settings: unknown): Row {
  return pick((settings ?? {}) as Row, toFieldTree(STUDY_SETTINGS))
}

/**
 * A survey's own questions are its Analysis. Everything else that was asked,
 * in a survey or around another study, is the Questionnaire.
 */
function pickQuestionsAndAnswers(studyType: string, shared: SharedSections, results: Row): Row {
  const full = { question: toFieldTree(QUESTION), answer: toFieldTree(ANSWER) }
  // The overview only charts how many people answered each question.
  const counted = { question: toFieldTree(COUNTED_QUESTION), answer: toFieldTree(['question_id']) }

  const sent = new Map<unknown, typeof full>()
  for (const question of rows(results.flowQuestions)) {
    if (studyType === 'survey' && question.section === 'survey') {
      if (shared.analysis) sent.set(question.id, full)
      else if (shared.overview) sent.set(question.id, counted)
    } else if (shared.questionnaire) {
      sent.set(question.id, full)
    }
  }

  const pickSent = (table: unknown, idField: string, part: keyof typeof full) =>
    rows(table).flatMap((row) => {
      const fields = sent.get(row[idField])
      return fields ? [pick(row, fields[part])] : []
    })

  return {
    flowQuestions: pickSent(results.flowQuestions, 'id', 'question'),
    flowResponses: pickSent(results.flowResponses, 'question_id', 'answer'),
  }
}

/** Metrics are totals, except for a few answers and addresses quoted in them. */
function withoutRawValues(metrics: unknown): unknown {
  const { taskMetrics, designMetrics, ...totals } = metrics as Row
  return {
    ...totals,
    ...(taskMetrics !== undefined && {
      taskMetrics: rows(taskMetrics).map((task) =>
        'lastPageUrls' in task ? { ...task, lastPageUrls: [] } : task
      ),
    }),
    ...(designMetrics !== undefined && {
      designMetrics: rows(designMetrics).map((design) => ({
        ...design,
        // The page counts answers. The rest quotes what people typed.
        questionMetrics: rows(design.questionMetrics).map(({ responseCount }) => ({ responseCount })),
      })),
    }),
  }
}

/** Outside Analysis, pages are only counted, so a label is as good as an address. */
function withoutPageAddresses(events: Row[]): Row[] {
  const labels = new Map<unknown, string>()
  return events.map((event) => {
    if (!event.page_url) return event
    let label = labels.get(event.page_url)
    if (!label) {
      label = `page-${labels.size + 1}`
      labels.set(event.page_url, label)
    }
    return { ...event, page_url: label }
  })
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value : []
}

function mergeNeeds(needs: Needs[]): Needs {
  const merged: Needs = {}
  for (const [table, fields] of needs.flatMap((need) => Object.entries(need))) {
    const known = merged[table]
    merged[table] = fields === WHOLE || known === WHOLE ? WHOLE : [...new Set([...(known ?? []), ...fields])]
  }
  return merged
}

/** `true` keeps the value, a nested tree keeps parts of it. */
interface FieldTree {
  [key: string]: true | FieldTree
}

function toFieldTree(fields: readonly string[]): FieldTree {
  const tree: FieldTree = {}
  for (const field of fields) {
    const keys = field.split('.')
    let branch = tree
    for (const [i, key] of keys.entries()) {
      const known = branch[key]
      if (known === true) break
      if (i === keys.length - 1) branch[key] = true
      else branch = branch[key] = known ?? {}
    }
  }
  return tree
}

function pickFromRows(table: unknown, fields: readonly string[]): Row[] {
  const tree = toFieldTree(fields)
  return rows(table).map((row) => pick(row, tree))
}

function pick(row: Row, tree: FieldTree): Row {
  const picked: Row = {}
  for (const [key, inner] of Object.entries(tree)) {
    const value = row[key]
    if (value === undefined) continue
    if (inner === true) picked[key] = value
    else if (value !== null && typeof value === 'object') picked[key] = pick(value as Row, inner)
  }
  return picked
}
