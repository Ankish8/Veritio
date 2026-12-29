/**
 * How long an upload may go without a new part before it counts as dead.
 *
 * The browser uploads in 10 MB parts, and a still screen or a quiet microphone
 * can take most of an hour to fill one. Waiting too long only delays when a
 * crashed session's recording shows up. Giving up too early cuts a live
 * recording short, and the rest of it is lost.
 */
export const UPLOAD_IDLE_LIMIT_MS = 60 * 60 * 1000

/**
 * Uploads last active before this moment are dead. `recordings.updated_at`
 * moves each time a part is confirmed, so compare against that.
 */
export function uploadIdleCutoff(now: number = Date.now()): string {
  return new Date(now - UPLOAD_IDLE_LIMIT_MS).toISOString()
}

/**
 * Whether the recording's file is in storage and can be played.
 *
 * `completed_at` is only written once the uploaded parts have been assembled,
 * so it stays true to the file while the status moves on to `transcribing`, or
 * to `failed` because the transcript could not be made. A deleted recording
 * keeps it too, so that status is ruled out first.
 */
export function hasPlayableFile(recording: {
  status: string | null
  completed_at?: string | null
}): boolean {
  if (recording.status === 'deleted') return false
  return (
    recording.status === 'ready' ||
    recording.status === 'completed' ||
    Boolean(recording.completed_at)
  )
}
