'use client'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useRouter } from 'next/navigation'
import { useHasOpenAiKey } from '@/hooks/use-has-openai-key'
import { OPENAI_KEY_REQUIRED_TOOLTIP, OPENAI_KEY_SETTINGS_HREF } from '@/lib/ai/byok'
import { BookOpen, Keyboard, Bell } from 'lucide-react'
import { useFloatingActionBar, type ActionButton } from './FloatingActionBarContext'
import { useNotifications } from '@/hooks/use-notifications'
import { cn } from '@/lib/utils'

// Global actions that appear on every page
const globalActions: ActionButton[] = [
  {
    // Global, not per-study: most of what lands in the inbox (exports, billing,
    // workspace events) has nothing to do with whichever study is open.
    id: 'notifications',
    icon: Bell,
    tooltip: 'Notifications',
  },
  {
    id: 'knowledge',
    icon: BookOpen,
    tooltip: 'Knowledge Base',
  },
  {
    id: 'shortcuts',
    icon: Keyboard,
    tooltip: 'Keyboard Shortcuts',
  },
]

// Shared button styles matching left sidebar
const iconButtonStyles = {
  base: 'size-10 rounded-lg transition-colors duration-200 flex items-center justify-center text-sidebar-foreground hover:bg-sidebar-primary/10 hover:text-sidebar-accent-foreground',
  active: 'bg-sidebar-primary/15 text-sidebar-accent-foreground',
}

/**
 * Badge component for action buttons
 * Shows a dot for boolean true, or a count for numbers
 */
function ActionBadge({ badge }: { badge: number | boolean }) {
  if (!badge) return null

  if (badge === true) {
    return (
      <span className="absolute top-1 -right-0.5 size-2.5 bg-red-500 rounded-full ring-2 ring-background" />
    )
  }

  return (
    <span className="absolute top-0.5 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 text-white text-[12px] font-medium rounded-full flex items-center justify-center ring-2 ring-background">
      {badge > 99 ? '99+' : badge}
    </span>
  )
}

function AIActionButton({
  button,
  isActive,
  onToggle,
}: {
  button: ActionButton
  isActive: boolean
  onToggle: () => void
}) {
  const Icon = button.icon
  const router = useRouter()
  const { hasKey, isLoading } = useHasOpenAiKey()

  // Veritio AI chat runs on OpenAI, which is bring-your-own-key. Without a key
  // the button is shown disabled, explains why, and links to the key setting.
  if (!isLoading && !hasKey) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            aria-disabled="true"
            aria-label={`${button.tooltip}: ${OPENAI_KEY_REQUIRED_TOOLTIP}`}
            className="relative my-0.5 size-9 rounded-[10px] flex items-center justify-center bg-sidebar text-sidebar-foreground opacity-50 ring-1 ring-border transition-opacity hover:opacity-70"
            onClick={() => router.push(OPENAI_KEY_SETTINGS_HREF)}
          >
            <Icon className="size-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-[240px]">
          <p className="font-medium">{button.tooltip}</p>
          <p>{OPENAI_KEY_REQUIRED_TOOLTIP}</p>
        </TooltipContent>
      </Tooltip>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="relative group my-0.5">
          <div
            className="absolute -inset-[4px] rounded-[14px] opacity-20 blur-xl group-hover:opacity-45 transition-opacity duration-300"
            style={{ background: 'conic-gradient(from 0deg at 50% 50%, #7c3aed, #2563eb, #06b6d4, #10b981, #f59e0b, #ec4899, #7c3aed)' }}
          />
          <div
            className="relative rounded-[11px] p-px z-10"
            style={{ background: 'conic-gradient(from 0deg at 50% 50%, #7c3aed, #2563eb, #06b6d4, #10b981, #f59e0b, #ec4899, #7c3aed)' }}
          >
            <button
              className={cn(
                'group/btn relative overflow-hidden size-9 rounded-[10px] flex items-center justify-center transition-colors duration-200',
                isActive
                  ? 'bg-primary text-white'
                  : 'bg-sidebar hover:bg-sidebar-accent text-sidebar-foreground'
              )}
              onClick={onToggle}
              aria-label={button.tooltip}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 -translate-x-full group-hover/btn:animate-[btn-shimmer_0.65s_ease-out_forwards]"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.13), transparent)' }}
              />
              <Icon className="size-4 relative z-10" />
              {button.badge && <ActionBadge badge={button.badge} />}
            </button>
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent side="left">
        <p>{button.tooltip}</p>
      </TooltipContent>
    </Tooltip>
  )
}

export function FloatingActionBarIcons() {
  const { activePanel, togglePanel, pageActions } = useFloatingActionBar()
  // Mounted in the dashboard layout, so this is the app-wide unread signal and
  // follows the user across pages.
  const { unreadCount } = useNotifications()

  const sortedPageActions = [...pageActions].sort((a, b) => (a.order ?? 10) - (b.order ?? 10))

  const aiAction = sortedPageActions.find((b) => b.id === 'ai-assistant')
  const otherPageActions = sortedPageActions.filter((b) => b.id !== 'ai-assistant' && !b.hidden)

  return (
    <div className="h-full flex flex-col items-center">
      {/* AI assistant pinned to very top */}
      {aiAction && (
        <AIActionButton
          button={aiAction}
          isActive={activePanel === aiAction.id}
          onToggle={() => togglePanel(aiAction.id)}
        />
      )}

      {/* Spacer + remaining icons at their original visual position */}
      <div className="mt-[52px] flex flex-col items-center">
        {otherPageActions.map((button) => {
          const Icon = button.icon
          const isActive = activePanel === button.id
          return (
            <Tooltip key={button.id}>
              <TooltipTrigger asChild>
                <button
                  className={cn(
                    iconButtonStyles.base,
                    isActive && iconButtonStyles.active,
                    'relative'
                  )}
                  onClick={() => togglePanel(button.id)}
                  aria-label={button.tooltip}
                >
                  <Icon className="size-4" />
                  {button.badge && <ActionBadge badge={button.badge} />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>{button.tooltip}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}

        {otherPageActions.length > 0 && (
          <div className="w-7 h-px bg-stone-300 dark:bg-stone-600 my-2" />
        )}

        {globalActions.map((button) => {
          const Icon = button.icon
          const isActive = activePanel === button.id
          const badge = button.id === 'notifications' ? unreadCount : 0
          const label = badge > 0 ? `${button.tooltip} (${badge} unread)` : button.tooltip
          return (
            <Tooltip key={button.id}>
              <TooltipTrigger asChild>
                <button
                  className={cn(
                    iconButtonStyles.base,
                    isActive && iconButtonStyles.active,
                    'relative'
                  )}
                  onClick={() => togglePanel(button.id)}
                  aria-label={label}
                >
                  <Icon className="size-4" />
                  {badge > 0 && <ActionBadge badge={badge} />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p>{label}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </div>
  )
}
