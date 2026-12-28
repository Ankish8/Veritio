/**
 * Study Type Icon Mapping
 *
 * Maps study types to their Lucide icon components.
 * This replaces scattered icon imports throughout the codebase.
 */

import {
  Layers3,
  GitBranch,
  ClipboardList,
  MousePointerClick,
  Frame,
  Eye,
  Globe,
  AppWindow,
  HelpCircle,
  MessagesSquare,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useMemo } from 'react'
import type { StudyType } from '@veritio/core'
import { useFeatureFlag } from '@/hooks/use-feature-flag'
import { getLiveWebsiteStudyLabel, getLiveWebsiteStudyVariant } from '@/lib/live-website/study-label'

/**
 * Map of study types to their icon components
 */
export const STUDY_TYPE_ICONS: Record<StudyType, LucideIcon> = {
  card_sort: Layers3,
  tree_test: GitBranch,
  survey: ClipboardList,
  first_click: MousePointerClick,
  prototype_test: Frame,
  first_impression: Eye,
  live_website_test: Globe,
  ai_interview: MessagesSquare,
}

/**
 * Get the icon component for a study type
 */
export function getStudyTypeIconComponent(studyType: StudyType): LucideIcon {
  return STUDY_TYPE_ICONS[studyType] ?? HelpCircle
}

/**
 * Study type display names
 */
export const STUDY_TYPE_NAMES: Record<StudyType, string> = {
  card_sort: 'Card Sort',
  tree_test: 'Tree Test',
  survey: 'Survey',
  first_click: 'First Click',
  prototype_test: 'Figma Prototype Test',
  first_impression: 'First Impression',
  // Two products (Website Prototype Test / Web App Test) share this type and
  // differ only by tracking mode, which a type-keyed map cannot see. Use
  // getLiveWebsiteStudyLabel from lib/live-website/study-label when settings
  // are in hand; this neutral name is the fallback.
  live_website_test: 'Website Test',
  ai_interview: 'AI Interview',
}

/**
 * Get the display name for a study type
 */
export function getStudyTypeDisplayName(studyType: StudyType): string {
  return STUDY_TYPE_NAMES[studyType] ?? studyType
}

/**
 * Study type subtitles — short context lines for lists/tables
 */
export const STUDY_TYPE_SUBTITLES: Record<StudyType, string> = {
  card_sort: 'Organize content into groups',
  tree_test: 'Test your navigation hierarchy',
  survey: 'Collect feedback with custom questions',
  first_click: 'Test where users click first',
  prototype_test: 'Test clickable Figma prototypes',
  first_impression: 'Capture reactions to brief exposure',
  live_website_test: 'Heatmaps, recordings, JS tracking',
  ai_interview: 'AI asks and follows up',
}

/**
 * Get the subtitle for a study type
 */
export function getStudyTypeSubtitle(studyType: StudyType): string {
  return STUDY_TYPE_SUBTITLES[studyType] ?? ''
}

/**
 * Study type descriptions
 */
export const STUDY_TYPE_DESCRIPTIONS: Record<StudyType, string> = {
  card_sort: 'Discover how users naturally organize and categorize your content',
  tree_test: 'Validate your navigation structure and information architecture',
  survey: 'Collect feedback and insights with customizable questionnaires',
  first_click: 'Measure where users click first on your designs to complete tasks',
  prototype_test: 'Test interactive Figma prototypes with real users to validate designs',
  first_impression: 'Capture immediate reactions by showing designs for a brief moment',
  live_website_test: 'Test any live website to capture authentic user interactions and feedback',
  ai_interview: 'An AI interviewer asks your questions, follows up on the answers and gives you full transcripts',
}

/**
 * Get the description for a study type
 */
export function getStudyTypeDescription(studyType: StudyType): string {
  return STUDY_TYPE_DESCRIPTIONS[studyType] ?? ''
}

/**
 * Icon and name of a study in lists and tables. Pass its settings when you have
 * them: only they say which of the two website products a study is. A type nobody
 * registered gets a question mark, never the icon and name of another type.
 */
export function getStudyTypeDisplay(studyType: string, settings?: unknown): { icon: LucideIcon; label: string } {
  if (studyType === 'live_website_test' && settings !== undefined) {
    const isPrototype = getLiveWebsiteStudyVariant(settings) === 'website_prototype'
    return { icon: isPrototype ? AppWindow : Globe, label: getLiveWebsiteStudyLabel(settings) }
  }
  return {
    icon: getStudyTypeIconComponent(studyType as StudyType),
    label: STUDY_TYPE_NAMES[studyType as StudyType] ?? studyType.replace(/_/g, ' '),
  }
}

/**
 * All study types in display order
 */
export const ALL_STUDY_TYPES: StudyType[] = [
  'card_sort',
  'tree_test',
  'survey',
  'first_click',
  'prototype_test',
  'first_impression',
  'live_website_test',
  'ai_interview',
]

/**
 * Use-case category for the creation grid
 */
export type UseCaseCategory = 'ia' | 'usability' | 'design' | 'feedback'

/**
 * A use-case card in the study creation flow.
 * Multiple use-cases can map to the same underlying StudyType.
 */
export interface UseCaseDefinition {
  id: string
  studyType: StudyType
  name: string
  subtitle: string
  description: string
  icon: LucideIcon
  category: UseCaseCategory
  defaultSettings?: Record<string, unknown>
  comingSoon?: boolean
}

/**
 * Use-case cards for the study creation grid.
 * Two cards can map to the same StudyType with different defaults.
 */
export const USE_CASES: UseCaseDefinition[] = [
  {
    id: 'card_sort',
    studyType: 'card_sort',
    name: 'Card Sort',
    subtitle: 'Organize content into groups',
    description: 'Discover how users naturally organize and categorize your content',
    icon: Layers3,
    category: 'ia',
  },
  {
    id: 'tree_test',
    studyType: 'tree_test',
    name: 'Tree Test',
    subtitle: 'Test your navigation hierarchy',
    description: 'Validate your navigation structure and information architecture',
    icon: GitBranch,
    category: 'ia',
  },
  {
    id: 'figma_prototype_test',
    studyType: 'prototype_test',
    name: 'Figma Prototype Test',
    subtitle: 'Test clickable Figma prototypes',
    description: 'Test interactive Figma prototypes with real users to validate designs',
    icon: Frame,
    category: 'usability',
  },
  {
    id: 'website_prototype_test',
    studyType: 'live_website_test',
    name: 'Website Prototype Test',
    subtitle: 'Just paste a URL, no code needed',
    description: 'Test any landing page or prototype from Lovable, v0, Bolt, Replit, or any URL',
    icon: AppWindow,
    category: 'usability',
    defaultSettings: { mode: 'reverse_proxy', createdFromUseCase: 'website_prototype_test' },
  },
  {
    id: 'web_app_test',
    studyType: 'live_website_test',
    name: 'Web App Test',
    subtitle: 'Install a snippet on your domain',
    description: 'Add a lightweight script to your production site for on-site testing with real users',
    icon: Globe,
    category: 'usability',
    defaultSettings: { mode: 'snippet', createdFromUseCase: 'web_app_test' },
  },
  {
    id: 'first_click',
    studyType: 'first_click',
    name: 'First Click Test',
    subtitle: 'Test where users click first',
    description: 'Measure where users click first on your designs to complete tasks',
    icon: MousePointerClick,
    category: 'design',
  },
  {
    id: 'first_impression',
    studyType: 'first_impression',
    name: 'First Impression Test',
    subtitle: 'Capture reactions to brief exposure',
    description: 'Capture immediate reactions by showing designs for a brief moment',
    icon: Eye,
    category: 'design',
  },
  {
    id: 'survey',
    studyType: 'survey',
    name: 'Survey',
    subtitle: 'Collect feedback with custom questions',
    description: 'Collect feedback and insights with customizable questionnaires',
    icon: ClipboardList,
    category: 'feedback',
  },
  {
    id: 'ai_interview',
    studyType: 'ai_interview',
    name: 'AI Interview',
    subtitle: 'AI asks and follows up',
    description: 'An AI interviewer asks your questions, follows up on the answers and gives you full transcripts',
    icon: MessagesSquare,
    category: 'feedback',
  },
]

/** Only shown to accounts that are allowed to use them, see /admin/feature-flags. */
const FLAGGED_STUDY_TYPES: Partial<Record<StudyType, string>> = { ai_interview: 'ai_interview' }

function useIsVisible(): (studyType: StudyType) => boolean {
  const { enabled: interviewsEnabled } = useFeatureFlag('ai_interview')
  return useCallback(
    (studyType) => FLAGGED_STUDY_TYPES[studyType] === undefined || interviewsEnabled,
    [interviewsEnabled]
  )
}

/**
 * Returns all visible study types.
 */
export function useVisibleStudyTypes(): StudyType[] {
  const isVisible = useIsVisible()
  return useMemo(() => ALL_STUDY_TYPES.filter(isVisible), [isVisible])
}

/**
 * The types to filter a list of studies by. Someone who can't create a type can
 * still have studies of it, made by a colleague.
 */
export function useStudyTypeFilterOptions(studies: ReadonlyArray<{ study_type: string }> | undefined): StudyType[] {
  const isVisible = useIsVisible()
  return useMemo(() => {
    const present = new Set((Array.isArray(studies) ? studies : []).map(({ study_type }) => study_type))
    return ALL_STUDY_TYPES.filter((type) => isVisible(type) || present.has(type))
  }, [isVisible, studies])
}

/**
 * Returns all visible use cases.
 */
export function useVisibleUseCases(): UseCaseDefinition[] {
  const isVisible = useIsVisible()
  return useMemo(() => USE_CASES.filter(({ studyType }) => isVisible(studyType)), [isVisible])
}
