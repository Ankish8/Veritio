'use client'

import { useId, useRef, type ChangeEvent, type FocusEvent } from 'react'
import { Image as ImageIcon, Link2, Loader2, X } from 'lucide-react'
import { isWebAddress, type GuideProblem, type Show } from '@veritio/interview-engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { GUIDE_LIMITS } from '@/lib/ai-interview/guide-limits'
import { writtenIn } from './guide-language'
import { ProblemLines } from './problem-lines'
import { completeAddress } from './question-text'
import { useFocusAfterRender } from './use-focus-after-render'
import { IMAGE_TYPES, useImageUpload } from './use-image-upload'
import { useShownProblems } from './use-shown-problems'

const INPUT = 'text-base sm:text-sm aria-[invalid=true]:border-destructive!'

interface ShowFieldProps {
  studyId: string
  show: Show | null
  onChange: (show: Show | null) => void
  problems: GuideProblem[]
  isRevealed: boolean
}

export function ShowField({ studyId, show, onChange, problems, isRevealed }: ShowFieldProps) {
  const id = useId()
  const groupRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const firstRef = useRef<HTMLInputElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  const focusAfterRender = useFocusAfterRender()
  const { shown, onBlur } = useShownProblems(problems, { isFilled: show !== null, isRevealed })
  const isAddressWrong = shown.length > 0 && show?.kind === 'link' && !isWebAddress(show.url.trim())

  const start = (next: Show | null) => {
    focusAfterRender(() => firstRef.current ?? addRef.current)
    onChange(next)
  }

  const { upload, isUploading, error } = useImageUpload(studyId, (url) => {
    const image: Show = { kind: 'image', url, label: show?.kind === 'image' ? show.label : '' }
    // People may have gone on with another field while it was uploading.
    const focused = document.activeElement
    if (focused === document.body || groupRef.current?.contains(focused)) start(image)
    else onChange(image)
  })

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) upload(file)
  }

  const handleBlur = ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
    if (!currentTarget.contains(relatedTarget)) onBlur()
  }

  const imageButton = (
    <Button
      ref={show ? undefined : addRef}
      variant="outline"
      size="xs"
      className="focus-visible:border-foreground"
      disabled={isUploading}
      onClick={() => fileRef.current?.click()}
    >
      {isUploading ? <Loader2 className="animate-spin" /> : <ImageIcon />}
      {isUploading ? 'Uploading' : show ? 'Change image' : 'Add image'}
    </Button>
  )

  return (
    <div ref={groupRef} role="group" aria-labelledby={id} className="space-y-2">
      <div className="space-y-1">
        <Label id={id}>
          Something to look at
          <span className="text-xs font-normal text-muted-foreground">(Optional)</span>
        </Label>
        <p className="text-xs text-muted-foreground">Participants see it next to the question.</p>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={handleFile}
        aria-label="Image file"
      />
      {show ? (
        <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row" onBlur={handleBlur}>
          {show.kind === 'image' && (
            // eslint-disable-next-line @next/next/no-img-element -- an image from storage in a fixed box
            <img
              src={show.url}
              alt={show.label || 'Image for this question'}
              className="h-24 w-36 shrink-0 rounded-md border bg-muted/30 object-contain"
            />
          )}
          <div className="flex min-w-0 flex-1 gap-1 sm:gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              {show.kind === 'link' && (
                <Input
                  ref={firstRef}
                  type="url"
                  inputMode="url"
                  value={show.url}
                  onChange={(event) => onChange({ ...show, url: event.target.value })}
                  onBlur={() => onChange({ ...show, url: completeAddress(show.url) })}
                  maxLength={GUIDE_LIMITS.showUrl}
                  placeholder="https://"
                  className={INPUT}
                  aria-label="Address of the link"
                  aria-invalid={isAddressWrong}
                  aria-describedby={`${id}-problem`}
                />
              )}
              <Input
                ref={show.kind === 'image' ? firstRef : undefined}
                value={show.label}
                onChange={(event) => onChange({ ...show, label: event.target.value })}
                lang={writtenIn(show.label)}
                maxLength={GUIDE_LIMITS.showLabel}
                placeholder={show.kind === 'image' ? 'What it shows, for example: our new menu' : 'What it is, for example: our shop'}
                className={INPUT}
                aria-label="What people are looking at"
                aria-invalid={shown.length > 0 && !isAddressWrong}
                aria-describedby={`${id}-problem`}
              />
              {show.kind === 'image' && imageButton}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground focus-visible:bg-accent focus-visible:text-foreground"
              onClick={() => start(null)}
              aria-label={show.kind === 'image' ? 'Remove image' : 'Remove link'}
            >
              <X />
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {imageButton}
          <Button
            variant="outline"
            size="xs"
            className="focus-visible:border-foreground"
            disabled={isUploading}
            onClick={() => start({ kind: 'link', url: '', label: '' })}
          >
            <Link2 />
            Add link
          </Button>
        </div>
      )}
      <p id={`${id}-problem`} role="status" className="text-xs">
        {error ? <span className="text-destructive">{error}</span> : <ProblemLines problems={shown} />}
      </p>
    </div>
  )
}
