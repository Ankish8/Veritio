import type { StudyMeta } from '@/components/builders/shared/types'
import { deepEqual } from '@/lib/utils/deep-equal'

/** The column of each setting. The status and the dates are not saved from here. */
const COLUMNS = {
  title: 'title',
  description: 'description',
  purpose: 'purpose',
  participantRequirements: 'participant_requirements',
  folderId: 'folder_id',
  fileAttachments: 'file_attachments',
  urlSlug: 'url_slug',
  language: 'language',
  password: 'password',
  sessionRecordingSettings: 'session_recording_settings',
  closingRule: 'closing_rule',
  responsePrevention: 'response_prevention_settings',
  notificationSettings: 'email_notification_settings',
  branding: 'branding',
  sharingSettings: 'sharing_settings',
} satisfies Record<Exclude<keyof StudyMeta, 'status' | 'createdAt' | 'updatedAt' | 'launchedAt'>, string>

/**
 * What a save has to send: only what changed since the last one. A tab that is behind would otherwise
 * undo what a teammate changed meanwhile, and even switch a public link on again.
 */
export function changedSettings(meta: StudyMeta, saved: StudyMeta | undefined): Record<string, unknown> {
  const settings = Object.keys(COLUMNS) as Array<keyof typeof COLUMNS>
  return Object.fromEntries(settings.filter((setting) => !saved || !deepEqual(meta[setting], saved[setting])).map((setting) => [COLUMNS[setting], meta[setting]]))
}
