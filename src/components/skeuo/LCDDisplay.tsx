import { cn } from '../../lib/utils'

interface LCDDisplayProps {
  value: string | number
  color?: 'green' | 'amber' | 'red'
  className?: string
}

const colorClasses = {
  green: 'text-emerald-300 drop-shadow-[0_0_8px_rgba(16,185,129,0.85)]',
  amber: 'text-cyan-200 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]',
  red: 'text-rose-300 drop-shadow-[0_0_8px_rgba(251,113,133,0.8)]',
}

export function LCDDisplay({ value, color = 'green', className }: LCDDisplayProps) {
  return (
    <div
      className={cn(
        'relative rounded-md border border-slate-900/60 bg-lcd-panel px-2.5 py-2 font-lcd text-2xl tracking-[0.2em] sm:px-3 sm:text-3xl sm:tracking-widest',
        'shadow-[inset_0_2px_4px_rgba(0,0,0,0.55),0_8px_12px_rgba(5,18,31,0.35)]',
        className,
      )}
    >
      <span className={cn('animate-lcd-scan', colorClasses[color])}>{value}</span>
      <span className="pointer-events-none absolute inset-0 rounded-md bg-gradient-to-b from-white/8 to-transparent" />
    </div>
  )
}
