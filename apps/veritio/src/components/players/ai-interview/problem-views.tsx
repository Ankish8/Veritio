'use client'

import { useLayoutEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { StatusScreen } from '@/components/players/shared/screen-layout'
import { BrandedButton } from '@/components/study-flow/player/step-layout'
import { Button } from '@/components/ui/button'
import type { Problem } from './requests'

type TeamProblem = 'signed_out' | 'no_access' | 'not_allowed' | 'unfinished_guide'

/** Only people in the team see these, so they are in English like the dashboard. */
const FOR_THE_TEAM: Record<TeamProblem | 'too_many', { title: string; message: string }> = {
  signed_out: {
    title: 'Sign in to try the interview',
    message: 'Only people in the team can try it out. Sign in, then open the preview again.',
  },
  no_access: {
    title: "You can't try this interview",
    message: 'Only people in the team can. Ask the owner of the study to add you.',
  },
  not_allowed: {
    title: "You can't try this interview",
    message: 'The account that owns this study needs access to AI interviews first.',
  },
  unfinished_guide: {
    title: 'The interview guide is not finished',
    message: 'Finish the guide in the builder, then try again.',
  },
  too_many: {
    title: 'No more test interviews today',
    message: 'Everyone can start 50 a day. Try again tomorrow.',
  },
}

const isForTheTeam = (problem: Problem): problem is TeamProblem => problem in FOR_THE_TEAM && problem !== 'too_many'

interface ProblemProps {
  problem: Problem
  onTryAgain: () => void
  onStartAgain: () => void
}

/** Instead of the interview, when it can't be opened. */
export function CannotStart({ problem, onTryAgain, onStartAgain, isPreview, studyCode }: ProblemProps & { isPreview: boolean; studyCode: string }) {
  const t = useTranslations('interview')

  if (isForTheTeam(problem) || (isPreview && problem === 'too_many')) {
    const signInPath = `/sign-in?redirect=${encodeURIComponent(`/s/${studyCode}?preview=true`)}`
    return (
      <div lang="en" dir="ltr" className="flex min-h-0 flex-1 flex-col">
        <StatusScreen
          variant="warning"
          {...FOR_THE_TEAM[problem]}
          actions={
            problem === 'signed_out' ? (
              <Button asChild size="lg">
                {/* The preview is shown in a frame, and signing in needs the whole window. */}
                <a href={signInPath} target="_top">
                  Sign in
                </a>
              </Button>
            ) : (
              problem === 'unfinished_guide' && <BrandedButton onClick={onTryAgain}>Try again</BrandedButton>
            )
          }
        />
      </div>
    )
  }

  switch (problem) {
    case 'closed':
      return <StatusScreen variant="warning" title={t('cannotStart.closedTitle')} message={t('cannotStart.closed')} />
    case 'gone':
      return (
        <StatusScreen
          variant="warning"
          title={t('cannotStart.goneTitle')}
          message={t('cannotStart.gone')}
          actions={<BrandedButton onClick={onStartAgain}>{t('startAgain')}</BrandedButton>}
        />
      )
    default:
      return (
        <StatusScreen
          variant="warning"
          title={t('cannotStart.title')}
          message={
            problem === 'offline'
              ? t('problems.offline')
              : t(problem === 'too_many' ? 'cannotStart.tooMany' : 'cannotStart.connection')
          }
          actions={<BrandedButton onClick={onTryAgain}>{t('tryAgain')}</BrandedButton>}
        />
      )
  }
}

interface NotSentProps extends ProblemProps {
  isAnswer: boolean
  onTakeBack: () => void
  /** It disappears by itself once the step gets through, and the button they are on goes with it. */
  onFocusLost: () => void
}

/** Above the answer box, when a step did not get through. */
export function NotSent({ problem, onTryAgain, onStartAgain, isAnswer, onTakeBack, onFocusLost }: NotSentProps) {
  const t = useTranslations()
  const area = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const panel = area.current
    return () => {
      if (panel?.contains(document.activeElement)) onFocusLost()
    }
  }, [onFocusLost])

  return (
    <div
      ref={area}
      role="alert"
      className="animate-in space-y-3 p-4 text-sm leading-relaxed duration-300 fade-in-0 motion-reduce:animate-none"
      style={{
        border: '1px solid var(--style-card-border)',
        borderRadius: 'var(--style-radius)',
        color: 'var(--style-text-primary)',
      }}
    >
      {isForTheTeam(problem) ? (
        <p lang="en" dir="ltr">
          {FOR_THE_TEAM[problem].title}. {FOR_THE_TEAM[problem].message}
        </p>
      ) : (
        <p>{t(`interview.problems.${problem === 'too_many' ? 'tooMany' : problem}`)}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {problem === 'gone' ? (
          <BrandedButton size="default" onClick={onStartAgain}>
            {t('interview.startAgain')}
          </BrandedButton>
        ) : (
          <>
            <BrandedButton size="default" onClick={onTryAgain}>
              {t('interview.tryAgain')}
            </BrandedButton>
            <BrandedButton size="default" variant="outline" onClick={onTakeBack}>
              {isAnswer ? t('interview.changeAnswer') : t('common.cancel')}
            </BrandedButton>
          </>
        )}
      </div>
    </div>
  )
}
