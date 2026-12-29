'use client'

import { useEffect, useMemo } from 'react'
import type { GuideDraft } from '@veritio/interview-engine'
import type { Participant, StudyFlowQuestionRow, StudyFlowResponseRow } from '@veritio/study-types'
import type { ParticipantDisplaySettings } from '@veritio/study-types/study-flow-types'
import { useIsMobile } from '@veritio/ui'
import { GridCell, GridCheckboxCell, GridHeaderCell, GridRow, ParticipantsListBase, type RowHandlers, type StandardStatusFilter } from '@/components/analysis/shared'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { useFilteredItems } from '@/contexts/segment-context'
import { useParticipantDetailPanel } from '@/hooks'
import { useExcludedParticipants } from '@/hooks/analysis'
import type { OVER_LIMIT } from '@/lib/ai-interview/outcomes'
import { formatTime } from '@/lib/utils'
import { answeredCount, type InterviewResult } from '@/services/results/ai-interview'
import { NeedsHelpBadge, StatusBadge } from './marks'
import { ParticipantPanel } from './participant-panel'
import type { Person } from './people'
import type { Visit } from './visit'

export type InterviewStatusFilter = StandardStatusFilter | typeof OVER_LIMIT

export interface InterviewParticipantsListProps {
  studyId: string
  guide: GuideDraft
  participants: Participant[]
  interviews: readonly InterviewResult[]
  people: ReadonlyMap<string, Person>
  flowQuestions: StudyFlowQuestionRow[]
  flowResponses: StudyFlowResponseRow[]
  displaySettings: ParticipantDisplaySettings | null
  statusFilter: InterviewStatusFilter
  onGoTo: (visit: Visit) => void
}

export interface ParticipantRow {
  participant_id: string
  participant: Participant
  person: Person
  /** Undefined when someone opened the link and did not start. */
  interview: InterviewResult | undefined
  isExcluded: boolean
}

/** Checkbox, participant, status, time taken, questions answered. Next to an open panel there is not enough room for all. */
const COLUMNS = {
  columnWidths: ['5%', '37%', '22%', '18%', '18%'],
  columnMinWidths: [48, 100, 190, 112, 112],
  columnVisibleFrom: [0, 0, 392, 700, 520],
}

export function InterviewParticipantsList({ studyId, guide, participants, interviews, people, flowQuestions, flowResponses, displaySettings, statusFilter, onGoTo }: InterviewParticipantsListProps) {
  const { excludedIds, toggleExclude, bulkToggleExclude, bulkDeleteParticipants } = useExcludedParticipants(studyId)
  const { renderDetailDialog, panelState, setPanelContent, closePanel } = useParticipantDetailPanel<ParticipantRow>()
  // Only a phone gets cards. On a laptop an open panel makes the list narrow too, and a switch to cards would lose the place in it.
  const isPhone = useIsMobile() ?? true

  const rows = useMemo(() => {
    const interviewOf = new Map(interviews.map((interview) => [interview.participantId, interview]))
    return participants.map((participant): Omit<ParticipantRow, 'isExcluded'> => ({
      participant_id: participant.id,
      participant,
      person: people.get(participant.id)!,
      interview: interviewOf.get(participant.id),
    }))
  }, [participants, interviews, people])

  const shown = useFilteredItems(rows)
    .map((row) => ({ ...row, isExcluded: excludedIds.has(row.participant_id) }))
    .filter(({ participant, isExcluded }) => {
      if (statusFilter === 'all') return true
      if (statusFilter === 'excluded') return isExcluded
      return !isExcluded && (statusFilter === 'included' || participant.status === statusFilter)
    })

  // The row of now, because someone may still be talking while their panel is open
  const openRow = rows.find(({ participant_id }) => participant_id === panelState?.row.participant_id)
  const isOpenExcluded = panelState ? excludedIds.has(panelState.row.participant_id) : false
  useEffect(() => {
    if (!panelState) return
    const { handlers } = panelState
    const row = openRow ?? panelState.row
    setPanelContent(
      <ParticipantPanel
        row={{ ...row, isExcluded: isOpenExcluded }}
        guide={guide}
        flowQuestions={flowQuestions}
        flowResponses={flowResponses}
        displaySettings={displaySettings}
        handlers={{
          ...handlers,
          onToggleExclude: toggleExclude,
          onClose: () => {
            closePanel()
            handlers.onClose()
            document.getElementById(openButtonId(row.participant_id))?.focus()
          },
        }}
        onOpenInterview={(interviewId) => {
          closePanel()
          onGoTo({ interviewId })
        }}
      />
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the callbacks are new on every render
  }, [panelState, openRow, isOpenExcluded, guide, flowQuestions, flowResponses, displaySettings, setPanelContent])

  return (
    <ParticipantsListBase
      items={shown}
      getParticipantId={(row) => row.participant_id}
      isExcluded={(row) => row.isExcluded}
      onExclusionChange={toggleExclude}
      onBulkExclusionChange={bulkToggleExclude}
      onDeleteParticipants={bulkDeleteParticipants}
      renderColumns={renderColumns}
      renderRow={renderRow}
      renderMobileCard={isPhone ? renderCard : undefined}
      renderDetailDialog={renderDetailDialog}
      {...COLUMNS}
      emptyTitle={participants.length === 0 ? 'No participants yet' : 'Nobody to show'}
      emptyDescription={participants.length === 0 ? 'People show up here when they open the interview.' : 'Nobody matches the filters. Choose another segment or status to see more people.'}
    />
  )
}

function renderColumns() {
  return (
    <>
      <GridHeaderCell>Participant</GridHeaderCell>
      <GridHeaderCell align="center">Status</GridHeaderCell>
      <GridHeaderCell align="center">Time taken</GridHeaderCell>
      <GridHeaderCell align="center">Questions answered</GridHeaderCell>
    </>
  )
}

function renderRow(row: ParticipantRow, _index: number, handlers: RowHandlers) {
  const { person, participant, interview, isExcluded } = row
  return (
    <GridRow key={person.id} className="has-focus-visible:bg-primary/10" onClick={handlers.onClick} isExcluded={isExcluded} isSelected={handlers.isSelected}>
      <GridCheckboxCell label={`Select ${person.name}`} checked={handlers.isSelected} onCheckedChange={handlers.onToggleSelect} />
      <GridCell>
        {/* Two lines at most. Without room next to the name, the marks take the place of the detail. */}
        <div className="flex max-h-10.5 flex-wrap items-center gap-x-2 overflow-hidden">
          <OpenButton person={person} onOpen={handlers.onClick} />
          <Marks row={row} />
          {person.detail && <p className="basis-full truncate text-muted-foreground">{person.detail}</p>}
        </div>
      </GridCell>
      <GridCell align="center"><StatusBadge status={participant.status} /></GridCell>
      <GridCell align="center">{formatTime(interview?.activeMs ?? null)}</GridCell>
      <GridCell align="center">{answered(interview)}</GridCell>
    </GridRow>
  )
}

/** On a phone, where the table has no room. */
function renderCard(row: ParticipantRow, _index: number, handlers: RowHandlers) {
  const { person, participant, interview, isExcluded } = row
  return (
    <div className={`flex items-start gap-3 px-1 py-3 has-focus-visible:bg-primary/10 ${isExcluded ? 'opacity-50' : ''} ${handlers.isSelected ? 'bg-muted' : ''}`} onClick={handlers.onClick}>
      <div className="pt-0.5" onClick={(event) => event.stopPropagation()}>
        <Checkbox aria-label={`Select ${person.name}`} checked={handlers.isSelected} onCheckedChange={handlers.onToggleSelect} />
      </div>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <OpenButton person={person} onOpen={handlers.onClick} />
          <StatusBadge status={participant.status} />
          <Marks row={row} />
        </div>
        {person.detail && <p className="truncate text-muted-foreground">{person.detail}</p>}
        <p className="text-muted-foreground">
          {interview ? `${formatTime(interview.activeMs)} · ${answered(interview)} questions answered` : 'Has not started the interview'}
        </p>
      </div>
    </div>
  )
}

const openButtonId = (participantId: string) => `open-${participantId}`

/** The whole row opens the interview, but only a button works without a mouse. */
function OpenButton({ person, onOpen }: { person: Person; onOpen: () => void }) {
  return (
    <button
      type="button"
      id={openButtonId(person.id)}
      onClick={(event) => {
        event.stopPropagation()
        onOpen()
      }}
      className="min-w-0 cursor-pointer truncate border-b border-dashed border-muted-foreground/50 font-medium transition-colors hover:border-solid hover:border-primary hover:text-primary focus-visible:border-solid focus-visible:border-primary focus-visible:text-primary"
    >
      {person.name}
    </button>
  )
}

function Marks({ row: { interview, isExcluded } }: { row: ParticipantRow }) {
  return (
    <>
      {interview?.mayNeedHelp && <NeedsHelpBadge className="shrink-0" />}
      {isExcluded && <Badge variant="secondary" className="shrink-0">Excluded</Badge>}
    </>
  )
}

function answered(interview: InterviewResult | undefined): string {
  return interview ? `${answeredCount(interview)}/${interview.questions.length}` : '-'
}
