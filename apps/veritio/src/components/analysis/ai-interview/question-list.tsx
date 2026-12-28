'use client'

import { useEffect, useRef, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { langOf } from './lang-of'

interface QuestionListProps {
  questions: Array<{ id: string; name: string; ask: string; answers: number }>
  sectionId: (questionId: string) => string
  onGoTo: (questionId: string) => void
}

/** Gets to a question without scrolling. Next to the answers, or above them where there is no room. */
export function QuestionList({ questions, sectionId, onGoTo }: QuestionListProps) {
  const list = useRef<HTMLOListElement>(null)
  const [current, choose] = useCurrent(questions.map(({ id }) => id), sectionId, list)

  return (
    <>
      {/* Stretched to the height of the answers, it would keep the browser from holding the place when new ones come in */}
      <nav aria-label="Questions" className="hidden @5xl:sticky @5xl:top-36 @5xl:block @5xl:self-start">
        <ol ref={list} role="list" className="-ml-3 max-h-[calc(100dvh-13rem)] space-y-0.5 overflow-y-auto">
          {questions.map(({ id, name, ask, answers }) => (
            <li key={id}>
              <button
                type="button"
                aria-current={id === current || undefined}
                onClick={() => {
                  choose(id)
                  onGoTo(id)
                }}
                className={cn(
                  'group flex w-full cursor-pointer gap-3 rounded-md px-3 py-2 text-left text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground',
                  id === current && 'bg-muted text-foreground'
                )}
              >
                <span className="line-clamp-2 min-w-0 flex-1 underline-offset-2 wrap-anywhere group-focus-visible:underline"><span className="sr-only">{name}: </span><span lang={langOf(ask)}>{ask}</span></span>
                <span className="tabular-nums">{answers}<span className="sr-only"> answers</span></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {questions.length > 1 && (
        <Select value="" onValueChange={onGoTo}>
          <SelectTrigger aria-label="Go to a question" className="mb-6 w-full @5xl:hidden">
            <SelectValue placeholder="Go to a question" />
          </SelectTrigger>
          <SelectContent className="max-w-[calc(100vw-2rem)]">
            {questions.map(({ id, name, ask }) => (
              <SelectItem key={id} value={id}>{name}: {ask}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </>
  )
}

/** The question next to the top of the list, which stays in place while the answers scroll. */
function useCurrent(ids: string[], sectionId: (id: string) => string, list: React.RefObject<HTMLElement | null>) {
  const [current, setCurrent] = useState(ids[0])
  const chosen = useRef<string | null>(null)
  const all = ids.join('\n')

  useEffect(() => {
    function update() {
      if (!list.current?.offsetParent) return
      const top = list.current.getBoundingClientRect().top + 8
      const passed = all.split('\n').filter((id) => document.getElementById(sectionId(id))!.getBoundingClientRect().top <= top)
      setCurrent(passed.at(-1) ?? all.split('\n')[0])
    }
    function onScroll({ target }: Event) {
      const { scrollTop, clientHeight, scrollHeight } = target instanceof Element ? target : document.documentElement
      const isAtEnd = scrollTop + clientHeight >= scrollHeight - 1
      // The last questions can't scroll up to the top of the list.
      if (isAtEnd && chosen.current) return
      chosen.current = null
      update()
    }
    update()
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => window.removeEventListener('scroll', onScroll, { capture: true })
  }, [all, sectionId, list])

  function choose(id: string) {
    chosen.current = id
    setCurrent(id)
  }

  return [ids.includes(current) ? current : ids[0], choose] as const
}
