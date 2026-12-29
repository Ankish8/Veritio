import { toast } from '@/components/ui/sonner'

export async function copyText(text: string, done: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(done)
  } catch {
    toast.error('Could not copy. Select the text and copy it yourself.')
  }
}
