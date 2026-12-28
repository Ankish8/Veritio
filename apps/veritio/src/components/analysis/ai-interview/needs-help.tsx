import { HeartHandshake } from 'lucide-react'
import type { InterviewResult } from '@/services/results/ai-interview'

/** Where they said it: right before the AI interviewer offered help. */
function placeOfWorry({ turns }: InterviewResult): number | null {
  const offered = turns.findIndex(({ kind }) => kind === 'check_in' || kind === 'help')
  return offered > 0 ? offered - 1 : null
}

interface NeedsHelpInterviewProps {
  interview: InterviewResult
  onGoTo: (position: number) => void
}

/** Above the transcript of someone who may need help. */
export function NeedsHelpInterview({ interview, onGoTo }: NeedsHelpInterviewProps) {
  if (!interview.mayNeedHelp) return null
  const place = placeOfWorry(interview)
  return (
    <NeedsHelpBox title={<p className="font-medium">May need help</p>}>
      <p>
        Something they said may mean that they need help from a person.{' '}
        {interview.endReason === 'distress' ? 'The AI interviewer showed the help message and ended the interview.' : 'The AI interviewer offered help and asked if they wanted to go on.'}
      </p>
      {place !== null && (
        <button type="button" onClick={() => onGoTo(place)} className={LINK}>
          Show what they said
        </button>
      )}
    </NeedsHelpBox>
  )
}

interface NeedsHelpListProps {
  interviews: readonly InterviewResult[]
  nameOf: (interview: InterviewResult) => string
  onOpen: (interviewId: string) => void
}

/** On the overview, so that nobody has to read every interview to find out. */
export function NeedsHelpList({ interviews, nameOf, onOpen }: NeedsHelpListProps) {
  const worrying = interviews.filter(({ mayNeedHelp }) => mayNeedHelp)
  if (worrying.length === 0) return null
  return (
    <NeedsHelpBox title={<h2 className="font-medium">{worrying.length === 1 ? '1 person may need help' : `${worrying.length} people may need help`}</h2>}>
      <p>Something they said may mean that they need help from a person. Read the interview and decide whether to reach out to them.</p>
      <ul role="list" className="flex flex-wrap gap-x-4 gap-y-1">
        {worrying.map((interview) => (
          <li key={interview.id}>
            <button type="button" onClick={() => onOpen(interview.id)} className={LINK}>
              {nameOf(interview)}
            </button>
          </li>
        ))}
      </ul>
    </NeedsHelpBox>
  )
}

const LINK = '-m-1 cursor-pointer p-1 font-medium underline underline-offset-4 hover:no-underline focus-visible:no-underline focus-visible:bg-amber-200/70 dark:focus-visible:bg-amber-900'

function NeedsHelpBox({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      <HeartHandshake aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-2">
        {title}
        {children}
      </div>
    </section>
  )
}
