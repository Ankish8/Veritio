import { aiInterviewInstructions, defaultStudyFlowSettings } from './defaults'

type Texts = Record<string, Record<string, unknown>>

// The instructions of the other study types have no translations yet
const ENGLISH = { ...defaultStudyFlowSettings, activityInstructions: aiInterviewInstructions } as unknown as Texts

/** New studies store the default texts in English. Those nobody changed are shown in the study's language. */
export function translateDefaults<Settings extends object>(settings: Settings, messages: Record<string, unknown>): Settings {
  const result = { ...settings } as Texts
  for (const [section, texts] of Object.entries(messages.defaults as Texts)) {
    const saved = result[section]
    const unchanged = Object.entries(texts).filter(([name]) => saved && wordsIn(saved[name]) === wordsIn(ENGLISH[section][name]))
    result[section] = { ...saved, ...Object.fromEntries(unchanged) }
  }
  return result as Settings
}

/** The rich text editor may write the same text with other tags. */
function wordsIn(text: unknown): string {
  return String(text ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}
