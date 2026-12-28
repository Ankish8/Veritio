'use client'

import { useEffect, useRef, useState } from 'react'
import { ALLOWED_IMAGE_TYPES, MAX_FILE_SIZES, uploadQuestionImage } from '@/lib/supabase/storage'

export const IMAGE_TYPES: readonly string[] = ALLOWED_IMAGE_TYPES

export function useImageUpload(studyId: string, onUploaded: (url: string) => void) {
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The question may have changed while the image was on its way
  const latest = useRef(onUploaded)
  useEffect(() => {
    latest.current = onUploaded
  })

  const upload = async (file: File) => {
    setError(refusal(file))
    if (refusal(file)) return
    setIsUploading(true)
    try {
      // Storage wants a uuid, and question ids are shorter than that
      const { url } = await uploadQuestionImage(studyId, crypto.randomUUID(), file)
      latest.current(url)
    } catch {
      setError("The image couldn't be uploaded. Try again.")
    } finally {
      setIsUploading(false)
    }
  }

  return { upload, isUploading, error }
}

function refusal({ type, size }: File): string | null {
  if (!IMAGE_TYPES.includes(type)) return 'Choose a PNG, JPG, GIF, WebP or SVG image.'
  if (size > MAX_FILE_SIZES.logo) return 'This image is larger than 5 MB. Choose a smaller one.'
  return null
}
