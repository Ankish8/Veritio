import { Users, type LucideIcon } from 'lucide-react'

interface NothingHereProps {
  icon: LucideIcon
  title: string
  children: React.ReactNode
  action?: React.ReactNode
}

export function NothingHere({ icon: Icon, title, children, action }: NothingHereProps) {
  return (
    <div className="py-12 text-center">
      <Icon aria-hidden="true" className="mx-auto size-12 text-muted-foreground/50" />
      <h3 className="mt-4 text-lg font-medium">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function EveryoneExcluded() {
  return <NothingHere icon={Users} title="Everyone is excluded">Include people again on the Participants tab to see results here.</NothingHere>
}
