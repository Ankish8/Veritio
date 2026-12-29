/**
 * Many places have to know every study type. Where one is forgotten, it shows up as a card sort, under its raw
 * name, or not at all.
 *
 * Adding a study type: put it into the constraint in a new migration, run this test, and work through what it lists.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cardSortSaveStrategy, getSaveStrategy } from '@/app/(dashboard)/projects/[projectId]/studies/[studyId]/builder/hooks/save-strategies'
import { newStudyTypeSchema as newApiStudyType, STUDY_TYPES as API_STUDY_TYPES } from '../api/v1/schemas'
import { contentTypesFor } from '../mcp/schemas/content'
import { newStudyTypeSchema as newMcpStudyType, STUDY_TYPES as MCP_STUDY_TYPES } from '../mcp/schemas/common'
import { SETTINGS_BY_TYPE } from '../mcp/schemas/settings'
import { getMethodologyGuidance } from '../services/assistant/methodology-guidance'
import { VALID_STUDY_TYPES } from '../services/assistant/shared-constants'
import { getToolsForStudyType } from '../services/assistant/tool-definitions'
import { createStudySchema } from '../services/types'
import { studyTypeEnum } from './events/schemas'
import { STUDY_TYPE_TABS } from './keyboard-shortcuts/builder-tab-config'
import { ALL_STUDY_TYPES, STUDY_TYPE_DESCRIPTIONS, STUDY_TYPE_ICONS, STUDY_TYPE_NAMES, STUDY_TYPE_SUBTITLES, USE_CASES } from './plugins/study-type-icons'
import { createStudyFlowSettings, migrateToStudyFlowSettings } from './study-flow/defaults'
import { STUDY_TYPE_LABELS } from './study-type-labels'
import { validateStudy } from './validation/study-validation'

const APP = process.cwd()
const REPO = resolve(APP, '../..')
const TYPES = typesTheDatabaseAccepts()

type Why = Record<string, string>
const OUTSIDE: Why = { ai_interview: 'the guide is written in the builder, so only the dashboard creates interviews' }
const ASSISTANT: Why = { ai_interview: 'the assistant can neither create interviews nor write their guide' }
const RECORDING: Why = { ai_interview: 'interviews are written, so nothing is recorded' }
const ARTICLES: Why = { ai_interview: 'the help next to results is the same for every study type' }
const REPORTS: Why = { ai_interview: 'there are no insights or PDF reports about interviews yet, which people are told' }
const COMPUTED: Why = { ai_interview: 'nothing about interviews is computed ahead' }
const ACTIVITY: Why = { survey: 'a survey has no activity besides its questions' }
/** Most of these fall back to a default. Nobody has gone through them yet. */
const OLDER: Why = { live_website_test: 'was left out before this test existed' }

/** `knows` is asked for every type. `except` holds the types that are left out on purpose. */
const PLACES: Array<{ place: string; file: string; knows: (type: any) => unknown; except?: Why }> = [
  { place: 'names on the server', file: 'lib/study-type-labels.ts', knows: inside(STUDY_TYPE_LABELS) },
  { place: 'names in the dashboard', file: 'lib/plugins/study-type-icons.ts', knows: inside(STUDY_TYPE_NAMES) },
  { place: 'icons', file: 'lib/plugins/study-type-icons.ts', knows: inside(STUDY_TYPE_ICONS) },
  { place: 'subtitles', file: 'lib/plugins/study-type-icons.ts', knows: inside(STUDY_TYPE_SUBTITLES) },
  { place: 'descriptions', file: 'lib/plugins/study-type-icons.ts', knows: inside(STUDY_TYPE_DESCRIPTIONS) },
  { place: 'the list of all types', file: 'lib/plugins/study-type-icons.ts', knows: among(ALL_STUDY_TYPES) },
  { place: 'the create menu', file: 'lib/plugins/study-type-icons.ts', knows: among(USE_CASES.map(({ studyType }) => studyType)) },
  { place: 'creating a study', file: 'services/types.ts', knows: among(createStudySchema.shape.study_type.options) },
  { place: 'background events', file: 'lib/events/schemas.ts', knows: among(studyTypeEnum.options) },
  {
    place: 'saving in the builder',
    file: 'app/(dashboard)/projects/[projectId]/studies/[studyId]/builder/hooks/save-strategies/index.ts',
    knows: (type) => type === 'card_sort' || getSaveStrategy(type) !== cardSortSaveStrategy,
  },
  {
    place: 'number keys for the builder tabs',
    file: 'lib/keyboard-shortcuts/builder-tab-config.ts',
    knows: inside(STUDY_TYPE_TABS),
    except: OLDER,
  },
  { place: 'the check before launch', file: 'lib/validation/study-validation.ts', knows: findsEmptyContent },
  {
    place: 'the text of the instructions step',
    file: 'lib/study-flow/defaults.ts',
    knows: (type) => instructionsFor(type) !== instructionsFor(undefined),
    except: ACTIVITY,
  },
  { place: 'the assistant: which study types exist', file: 'services/assistant/shared-constants.ts', knows: among([...VALID_STUDY_TYPES]), except: ASSISTANT },
  { place: 'the assistant: advice', file: 'services/assistant/methodology-guidance.ts', knows: getMethodologyGuidance },
  {
    place: 'the assistant: results',
    file: 'services/assistant/tool-definitions.ts',
    knows: (type) => getToolsForStudyType(type).some(({ function: { name } }) => /^get_\w+_results$/.test(name)),
  },
  { place: 'MCP: study types', file: 'mcp/schemas/common.ts', knows: among(MCP_STUDY_TYPES) },
  { place: 'MCP: creating a study', file: 'mcp/schemas/common.ts', knows: among(newMcpStudyType.options), except: OUTSIDE },
  { place: 'MCP: settings', file: 'mcp/schemas/settings.ts', knows: inside(SETTINGS_BY_TYPE) },
  { place: 'MCP: content', file: 'mcp/schemas/content.ts', knows: (type) => contentTypesFor(type).length > contentTypesFor('none').length },
  { place: 'REST API: study types', file: 'api/v1/schemas.ts', knows: among(API_STUDY_TYPES) },
  { place: 'REST API: creating a study', file: 'api/v1/schemas.ts', knows: among(newApiStudyType.options), except: OUTSIDE },
]

describe('every study type is known to', () => {
  it.each(PLACES)('$place', ({ place, file, knows, except = {} }) => {
    const missing = TYPES.filter((type) => !knows(type) && !(type in except))
    expect(missing, `${place}: add ${missing.join(', ')} in src/${file}`).toEqual([])
  })
})

/** Files that list most study types and leave some out on purpose. */
const LEFT_OUT: Record<string, Why> = {
  'src/app/(public)/results/public/[token]/public-results-client.tsx': { ai_interview: 'public pages only have numbers about interviews, see page.tsx' },
  'src/app/(dashboard)/projects/[projectId]/studies/[studyId]/builder/lib/get-builder-data.ts': OLDER,
  'src/app/(dashboard)/projects/[projectId]/studies/[studyId]/results/hooks/use-results-panels.tsx': { ...ARTICLES, ...OLDER },
  'src/app/(dashboard)/projects/[projectId]/studies/[studyId]/results/lib/get-results-data.ts': OLDER,
  'src/components/analysis/shared/assistant/assistant-panel.tsx': { ...ASSISTANT, ...OLDER },
  'src/components/analysis/shared/assistant/suggestion-chips.tsx': OLDER,
  'src/components/builders/shared/tabs/settings/session-recording-card.tsx': OLDER,
  'src/components/dashboard/study-type-card.tsx': {
    prototype_test: 'its colors go by use case, and this type has two',
    live_website_test: 'its colors go by use case, and this type has two',
  },
  'src/components/generative-ui/draft-settings-panel.tsx': ASSISTANT,
  'src/components/players/shared/welcome-screen.tsx': OLDER,
  'src/hooks/use-time-estimate.ts': ACTIVITY,
  'src/lib/export/pdf/pdf-builder.ts': REPORTS,
  'src/lib/export/pdf/types.ts': OLDER,
  'src/lib/keyboard-shortcuts/builder-shortcuts.ts': OLDER,
  'src/lib/keyboard-shortcuts/builder-tab-config.ts': OLDER,
  'src/lib/prefetch/results-tab-prefetch.ts': OLDER,
  'src/lib/segment-conditions/condition-configs.ts': OLDER,
  'src/lib/segment-conditions/types.ts': OLDER,
  'src/lib/segment-matching/study-data-builders.ts': OLDER,
  'src/services/assistant/builder-tools.ts': ACTIVITY,
  'src/services/assistant/create-tool-definitions.ts': ASSISTANT,
  'src/services/assistant/create-tools.ts': ASSISTANT,
  'src/services/assistant/shared-constants.ts': ASSISTANT,
  'src/services/export/data-formatter.ts': OLDER,
  'src/services/export/export-service.ts': OLDER,
  'src/services/insights/data-summarizer.ts': REPORTS,
  'src/services/insights/prompts.ts': REPORTS,
  'src/services/insights/section-definitions.ts': REPORTS,
  'src/steps/api/assistant/chat-gates.ts': ASSISTANT,
  'src/steps/events/process-closure-analysis.step.ts': { ...COMPUTED, ...OLDER },
  'src/steps/events/process-results-analysis.step.ts': COMPUTED,
  'packages/@veritio/analysis-shared/src/components/downloads-tab-base.tsx': OLDER,
  'packages/@veritio/analysis-shared/src/components/shared/study-info-panel-types.ts': OLDER,
  'packages/@veritio/analysis-shared/src/components/shared/test-settings-section.tsx': OLDER,
  'packages/@veritio/prototype-test/src/components/study-flow/builder/sections/instructions-section.tsx': ACTIVITY,
  'packages/@veritio/prototype-test/src/stores/study-flow-player/navigation.ts': OLDER,
  'packages/@veritio/prototype-test/src/stores/study-flow-player/progressive-reveal.ts': OLDER,
  'packages/@veritio/prototype-test/src/stores/study-flow-player/stores/context-store.ts': OLDER,
  'packages/@veritio/prototype-test/src/stores/study-flow-player/types.ts': OLDER,
  'packages/@veritio/study-flow/src/player/screens/recording-consent-screen.tsx': RECORDING,
}

/** A file that lists this many study types has to know them all. */
const MOST = 6

describe('files that list most study types', () => {
  const files = filesThatListStudyTypes()

  it('list all of them', () => {
    const incomplete = files.flatMap(({ file, listed }) => {
      const missing = TYPES.filter((type) => !listed.includes(type) && !(type in (LEFT_OUT[file] ?? {})))
      return missing.length > 0 ? [`${file} misses ${missing.join(', ')}`] : []
    })
    expect(incomplete, 'Add the study type there. If it is left out on purpose, say why in LEFT_OUT.').toEqual([])
  })

  it('are only excused as long as they need it', () => {
    const outdated = Object.entries(LEFT_OUT).flatMap(([file, why]) => {
      const listed = files.find((entry) => entry.file === file)?.listed
      return Object.keys(why).filter((type) => !listed || listed.includes(type)).map((type) => `${file}: ${type}`)
    })
    expect(outdated, 'Remove these from LEFT_OUT').toEqual([])
  })
})

function typesTheDatabaseAccepts(): string[] {
  const folder = join(APP, 'supabase/migrations')
  const constraint = /ADD CONSTRAINT studies_study_type_check\s+CHECK \(([\s\S]*?)\);/
  for (const name of readdirSync(folder).sort().reverse()) {
    const found = constraint.exec(readFileSync(join(folder, name), 'utf8'))
    if (found) return [...found[1].matchAll(/'(\w+)'/g)].map(([, type]) => type)
  }
  throw new Error('No migration sets the constraint studies_study_type_check')
}

function inside(entries: Record<string, unknown>) {
  return (type: string) => entries[type]
}

function among(list: readonly string[]) {
  return (type: string) => list.includes(type)
}

type StudyType = Parameters<typeof validateStudy>[0]['studyType']

function instructionsFor(studyType: StudyType | undefined): string {
  return migrateToStudyFlowSettings(null, null, undefined, studyType).activityInstructions.part1
}

/** An empty study can't be launched. If nothing is found, nobody looked at the content of this type. */
function findsEmptyContent(studyType: StudyType): boolean {
  const questions = { screeningQuestions: [], preStudyQuestions: [], postStudyQuestions: [] }
  const { issues } = validateStudy({ studyType, flowSettings: createStudyFlowSettings(), ...questions })
  return issues.some(({ section }) => section.endsWith('_content'))
}

function filesThatListStudyTypes(): Array<{ file: string; listed: string[] }> {
  const packages = join(REPO, 'packages/@veritio')
  const folders = [join(APP, 'src'), ...readdirSync(packages).map((name) => join(packages, name, 'src'))]
  const patterns = TYPES.map((type) => ({ type, pattern: new RegExp(`(['"])${type}\\1|\\b${type}\\??:`) }))

  return folders.flatMap(sourceFiles).flatMap((path) => {
    const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gm, '')
    const listed = patterns.filter(({ pattern }) => pattern.test(code)).map(({ type }) => type)
    if (listed.length < MOST) return []
    return [{ file: path.startsWith(APP) ? path.slice(APP.length + 1) : path.slice(REPO.length + 1), listed }]
  })
}

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !/\.(test|stories|generated|types)\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}
