'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { Language } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { clearSavedProgress } from '@/hooks/use-progress-restoration'
import type { InterviewTurn, InterviewView } from '@/lib/ai-interview/types'
import { usePlayerActions, useStudyFlowPlayerStore } from '@/stores/study-flow-player'
import { AnswerBox } from './answer-box'
import { AskFirst } from './ask-first'
import { CheckIn } from './check-in'
import { leavesQuietly, lineLanguage } from './conversation'
import { ConversationView } from './conversation-view'
import { Ending } from './ending'
import { InterviewFrame, InterviewLoading } from './interview-frame'
import type { InterviewState } from './interview-store'
import { keptInBrowser, keptNowhere } from './kept-text'
import { CannotStart, NotSent } from './problem-views'
import { participantRequests, registrationProblem, testRequests, type ParticipantDetails } from './requests'
import { useInterview } from './use-interview'
import { focusOnLaptops } from './use-media'

interface AiInterviewPlayerProps {
  studyId: string
  studyCode: string
  isPreview: boolean
  /** Null until the server knows the participant. */
  sessionToken: string | null
  /** The HTTP status when that failed, or 0 when no reply came. */
  sessionError: number | null
  onStartSession: () => void
  participant: ParticipantDetails
  onComplete: () => void
}

function startAgain(studyCode: string) {
  clearSavedProgress(studyCode)
  window.location.reload()
}

export function AiInterviewPlayer(props: AiInterviewPlayerProps) {
  const { studyCode, isPreview, sessionToken, sessionError, onStartSession } = props
  const cannotRegister = !isPreview && !sessionToken && sessionError !== null

  useEffect(() => {
    if (!cannotRegister) return
    window.addEventListener('online', onStartSession)
    return () => window.removeEventListener('online', onStartSession)
  }, [cannotRegister, onStartSession])

  if (!isPreview && !sessionToken) {
    if (sessionError === null) return <InterviewLoading />
    return (
      <CannotStart
        problem={registrationProblem(sessionError)}
        isPreview={false}
        studyCode={studyCode}
        onTryAgain={onStartSession}
        onStartAgain={() => startAgain(studyCode)}
      />
    )
  }
  return <Interview key={sessionToken} {...props} />
}

function Interview({ studyId, studyCode, isPreview, sessionToken, participant, onComplete }: AiInterviewPlayerProps) {
  const interview = useInterview(
    isPreview ? `test of ${studyId}` : `${sessionToken}`,
    () => (isPreview ? testRequests(studyId) : participantRequests(studyCode, `${sessionToken}`, participant)),
    isPreview ? keptNowhere : keptInBrowser
  )
  const { view, problem, newFrom } = interview
  const onStartAgain = () => startAgain(studyCode)

  return (
    <>
      {/* It has to be there before the first line, or nothing is read out. */}
      <NewLines turns={view?.turns ?? []} from={newFrom} language={view?.language ?? 'en'} />
      {view ? (
        <OpenInterview interview={interview} view={view} isPreview={isPreview} onComplete={onComplete} onStartAgain={onStartAgain} />
      ) : problem ? (
        <CannotStart
          problem={problem}
          isPreview={isPreview}
          studyCode={studyCode}
          onTryAgain={() => void interview.tryAgain()}
          onStartAgain={onStartAgain}
        />
      ) : (
        <InterviewLoading />
      )}
    </>
  )
}

interface OpenInterviewProps {
  interview: InterviewState
  view: InterviewView
  isPreview: boolean
  onComplete: () => void
  onStartAgain: () => void
}

function OpenInterview({ interview, view, isPreview, onComplete, onStartAgain }: OpenInterviewProps) {
  const t = useTranslations('interview')
  const { goToStep, setActivityComplete } = usePlayerActions()
  const helpRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const endRef = useRef<HTMLButtonElement>(null)
  const [isEnding, setIsEnding] = useState(false)
  const focusBox = useCallback(() => focusOnLaptops(boxRef.current), [])

  const { draft, sent, waiting, problem, wasReturned } = interview
  const { question, totalQuestions, checkingIn, endReason } = view
  const hasEnded = view.status === 'ended'
  const isDistress = endReason === 'distress'
  const isQuiet = leavesQuietly(view)
  const questionsFollow = useStudyFlowPlayerStore((state) => state.isStepEnabled('post_study')) && !isQuiet
  const canSend = !waiting && sent === null
  const title = hasEnded ? t('ended') : question ? t('question', { number: question.number, total: totalQuestions }) : t('lastQuestion')

  // Not only with the button below: many people leave as soon as it is over.
  useEffect(() => {
    if (hasEnded) setActivityComplete(true)
  }, [hasEnded, setActivityComplete])

  return (
    <InterviewFrame
      title={title}
      progress={view.progress}
      actions={
        <>
          {isPreview && (
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Start over"
              title="Start over"
              disabled={waiting}
              onClick={() => void interview.startOver()}
              className="focus-visible:bg-(--style-text-primary)/10"
            >
              <RotateCcw />
            </Button>
          )}
          {!hasEnded && (
            <Button
              ref={endRef}
              variant="ghost"
              className="px-3 focus-visible:bg-(--style-text-primary)/10"
              disabled={waiting}
              onClick={() => setIsEnding(true)}
            >
              {t('end')}
            </Button>
          )}
        </>
      }
    >
      <ConversationView
        view={view}
        sent={sent}
        waiting={waiting}
        hasProblem={problem !== null}
        newFrom={interview.newFrom}
        shows={interview.shows}
        helpRef={helpRef}
      />
      <footer className="shrink-0 space-y-3 p-3 sm:p-4">
        {problem && (
          <NotSent
            problem={problem}
            isAnswer={sent?.event.type === 'answer'}
            onTryAgain={() => void interview.tryAgain()}
            onTakeBack={() => {
              interview.takeBack()
              boxRef.current?.focus()
            }}
            onStartAgain={onStartAgain}
            onFocusLost={focusBox}
          />
        )}
        {hasEnded ? (
          <Ending
            isDistress={isDistress}
            questionsFollow={questionsFollow}
            helpRef={helpRef}
            unsent={draft.trim()}
            onContinue={isQuiet ? () => goToStep('thank_you') : onComplete}
          />
        ) : (
          <>
            {wasReturned && (
              <p role="status" className="px-1 text-sm" style={{ color: 'var(--style-text-secondary)' }}>
                {t('returned')}
              </p>
            )}
            {checkingIn && (
              <CheckIn
                disabled={!canSend}
                onGoOn={() => {
                  void interview.skip()
                  focusBox()
                }}
                onStop={() => void interview.end()}
              />
            )}
            <AnswerBox
              boxRef={boxRef}
              draft={draft}
              onType={interview.type}
              canSend={canSend}
              onSend={() => void interview.answer()}
              onSkip={checkingIn ? undefined : () => void interview.skip()}
            />
          </>
        )}
      </footer>

      <AskFirst
        isOpen={isEnding}
        onOpenChange={setIsEnding}
        title={t('endTitle')}
        message={[t('endMessage'), draft.trim() && t('endUnsent')].filter(Boolean).join(' ')}
        confirm={t('end')}
        cancel={t('goOn')}
        onConfirm={() => void interview.end()}
        onClosed={() => (waiting ? focusBox() : endRef.current?.focus())}
      />
    </InterviewFrame>
  )
}

/** For screen readers. The help message is missing here because it gets the focus, which reads it out as well. */
function NewLines({ turns, from, language }: { turns: readonly InterviewTurn[]; from: number; language: Language }) {
  return (
    <div aria-live="polite" className="sr-only">
      {turns
        .filter(({ role, kind, position }) => role === 'interviewer' && kind !== 'help' && position >= from)
        .map(({ position, text }) => (
          <p key={position} lang={lineLanguage(text, language)}>
            {text}
          </p>
        ))}
    </div>
  )
}
