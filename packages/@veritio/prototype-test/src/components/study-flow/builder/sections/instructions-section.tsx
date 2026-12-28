'use client'

import { Label } from '@veritio/ui/components/label'
import { StartPageFacts } from '@/components/builders/ai-interview/start-page-facts'
import { useStudyFlowBuilderStore } from '@veritio/prototype-test/stores'
import { cardSortInstructions, treeTestInstructions, prototypeTestInstructions, firstClickInstructions, firstImpressionInstructions, liveWebsiteTestInstructions, aiInterviewInstructions } from '@veritio/prototype-test/lib/study-flow/defaults'
import { Button } from '@veritio/ui/components/button'
import { RotateCcw, ExternalLink } from 'lucide-react'
import { CollaborativeField, CollaborativeRichText } from './collaborative-field'

interface InstructionsSectionProps {
  studyType: 'card_sort' | 'tree_test' | 'prototype_test' | 'first_click' | 'first_impression' | 'live_website_test' | 'ai_interview'
  studyId: string
  onNavigateToContent?: () => void
}

const STUDY_TYPE_LABELS = {
  card_sort: { name: 'Card Sorting', editLabel: 'Cards' },
  tree_test: { name: 'Tree Testing', editLabel: 'Tree' },
  prototype_test: { name: 'Prototype Testing', editLabel: 'Prototype' },
  first_click: { name: 'First-Click Testing', editLabel: 'Tasks' },
  first_impression: { name: 'First Impression Testing', editLabel: 'Designs' },
  live_website_test: { name: 'Live Website Testing', editLabel: 'Tasks' },
  ai_interview: { name: 'AI Interview', editLabel: 'Interview' },
} as const

const ACTIVITY_TEXTS = {
  heading: (name: string) => `${name} Instructions`,
  about: 'Explain to participants how to complete the activity.',
  part1Label: 'Initial Instructions',
  part1Placeholder: 'Enter instructions shown before the activity begins...',
  part1Hint: 'These instructions are shown before the participant starts.',
}

const INTERVIEW_TEXTS: typeof ACTIVITY_TEXTS = {
  heading: () => 'Start page',
  about: 'Always on, because people agree to the interview here.',
  part1Label: 'Your text',
  part1Placeholder: 'For example: We want to make paying bills easier, and your experience helps us do that.',
  part1Hint: 'Say what the interview is about and who is asking.',
}

export function InstructionsSection({ studyType, studyId, onNavigateToContent }: InstructionsSectionProps) {
  const { flowSettings, updateInstructionsSettings } = useStudyFlowBuilderStore()
  const { activityInstructions } = flowSettings

  const resetToDefault = () => {
    if (studyType === 'card_sort') {
      updateInstructionsSettings({
        enabled: true,
        title: 'Instructions',
        part1: cardSortInstructions.open.part1,
        part2: cardSortInstructions.open.part2,
      })
    } else if (studyType === 'tree_test') {
      updateInstructionsSettings({
        enabled: true,
        title: 'Instructions',
        part1: treeTestInstructions.part1,
        part2: treeTestInstructions.part2,
      })
    } else if (studyType === 'prototype_test') {
      updateInstructionsSettings({
        enabled: true,
        title: 'Instructions',
        part1: prototypeTestInstructions.part1,
        part2: prototypeTestInstructions.part2,
      })
    } else if (studyType === 'first_click') {
      updateInstructionsSettings({
        enabled: true,
        title: 'Instructions',
        part1: firstClickInstructions.part1,
        part2: firstClickInstructions.part2,
      })
    } else if (studyType === 'first_impression') {
      updateInstructionsSettings({
        enabled: true,
        title: 'Instructions',
        part1: firstImpressionInstructions.part1,
        part2: firstImpressionInstructions.part2,
      })
    } else if (studyType === 'live_website_test') {
      updateInstructionsSettings({
        enabled: true,
        title: 'Instructions',
        part1: liveWebsiteTestInstructions.part1,
        part2: liveWebsiteTestInstructions.part2,
      })
    } else if (studyType === 'ai_interview') {
      updateInstructionsSettings({
        enabled: true,
        title: aiInterviewInstructions.title,
        part1: aiInterviewInstructions.part1,
        part2: aiInterviewInstructions.part2,
      })
    }
  }

  const labels = STUDY_TYPE_LABELS[studyType]
  const isInterview = studyType === 'ai_interview'
  const texts = isInterview ? INTERVIEW_TEXTS : ACTIVITY_TEXTS

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-48 flex-1">
          <h4 className="text-sm font-medium">
            {texts.heading(labels.name)}
          </h4>
          <p className="text-sm text-muted-foreground">
            {texts.about}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateToContent && (
            <Button
              variant="default"
              size="sm"
              onClick={onNavigateToContent}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Edit {labels.editLabel}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={resetToDefault}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset to Default
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="instructions-title">Title</Label>
        <CollaborativeField
          id="instructions-title"
          fieldPath="flow.instructions.title"
          value={activityInstructions.title}
          onChange={(value) => updateInstructionsSettings({ title: value })}
          placeholder="Instructions"
        />
      </div>

      <div className="space-y-2">
        <Label>{texts.part1Label}</Label>
        <CollaborativeRichText
          fieldPath="flow.instructions.part1"
          content={activityInstructions.part1}
          onChange={(html) => updateInstructionsSettings({ part1: html })}
          placeholder={texts.part1Placeholder}
          minHeight="150px"
          studyId={studyId}
        />
        <p className="text-xs text-muted-foreground">
          {texts.part1Hint}
        </p>
      </div>

      {isInterview ? (
        <StartPageFacts />
      ) : (
        <div className="space-y-2">
          <Label>Secondary Instructions (Optional)</Label>
          <CollaborativeRichText
            fieldPath="flow.instructions.part2"
            content={activityInstructions.part2 || ''}
            onChange={(html) => updateInstructionsSettings({ part2: html || undefined })}
            placeholder="Additional instructions shown after they begin..."
            minHeight="100px"
            studyId={studyId}
          />
          <p className="text-xs text-muted-foreground">
            Optional: Show additional guidance after the participant makes their first action.
          </p>
        </div>
      )}
    </div>
  )
}
