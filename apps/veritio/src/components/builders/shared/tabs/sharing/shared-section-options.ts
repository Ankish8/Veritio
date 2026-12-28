import type { SharedSections } from '@/services/results/public-results-payload'

export interface SharedSectionOption {
  key: keyof SharedSections
  label: string
  description: string
}

/** What an owner can include in a shared results link, in the order shown. */
export function getSharedSectionOptions(studyType?: string): SharedSectionOption[] {
  const isWebsiteTest = studyType === 'live_website_test'

  return [
    { key: 'overview', label: 'Overview', description: 'Summary statistics and completion rates' },
    {
      key: 'participants',
      label: 'Participants',
      description: isWebsiteTest
        ? 'Each participant, with any names and emails you collected'
        : 'Who gave each written answer, with any names and emails you collected',
    },
    { key: 'analysis', label: 'Analysis', description: 'Main study results and visualizations' },
    { key: 'questionnaire', label: 'Questionnaire', description: 'Pre/post survey responses' },
    // Only website tests show recordings on their shared page.
    ...(isWebsiteTest
      ? [
          {
            key: 'recordings' as const,
            label: 'Recordings',
            description: 'Session videos, including voice and webcam if you recorded them',
          },
        ]
      : []),
    { key: 'aiInsights', label: 'AI Insights', description: 'AI-generated insights report with charts' },
  ]
}
