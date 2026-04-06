import { cn } from '../../lib/utils'

interface BoltBadgeProps {
  status: 'ok' | 'warning' | 'critical'
  text: string
}

const statusStyle = {
  ok: 'bg-gradient-to-b from-zinc-300 to-zinc-500 text-zinc-900',
  warning: 'bg-gradient-to-b from-orange-300 to-orange-600 text-orange-950',
  critical: 'bg-gradient-to-b from-red-300 to-red-700 text-red-950',
}

export function BoltBadge({ status, text }: BoltBadgeProps) {
  return (
    <div
      className={cn(
        'relative inline-flex items-center gap-3 rounded-md border border-zinc-700 px-3 py-2 text-xs font-bold uppercase tracking-[0.15em] shadow-skeuo',
        statusStyle[status],
      )}
    >
      <span className="h-2.5 w-2.5 rounded-full border border-zinc-700 bg-zinc-100 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)]" />
      {text}
      <span className="h-2.5 w-2.5 rounded-full border border-zinc-700 bg-zinc-100 shadow-[inset_0_1px_1px_rgba(255,255,255,0.7)]" />
    </div>
  )
}
