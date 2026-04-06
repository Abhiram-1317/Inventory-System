import { motion } from 'framer-motion'
import { cn } from '../../lib/utils'

interface GaugeMeterProps {
  value: number
  max?: number
  label: string
  className?: string
}

export function GaugeMeter({ value, max = 100, label, className }: GaugeMeterProps) {
  const angle = (Math.max(0, Math.min(value, max)) / max) * 180 - 90

  return (
    <div className={cn('rounded-lg border border-white/55 bg-copper-panel p-3 shadow-skeuo sm:rounded-xl sm:p-4', className)}>
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-800 sm:text-sm sm:tracking-[0.18em]">{label}</div>
      <div className="relative mt-3 h-24 overflow-hidden rounded-t-full border border-slate-700 bg-slate-900/75 sm:mt-4 sm:h-28">
        <div className="absolute inset-2 rounded-t-full border border-slate-600 bg-[radial-gradient(circle_at_50%_100%,rgba(56,189,248,0.35),rgba(15,23,42,1)_60%)]" />
        <motion.div
          initial={{ rotate: -90 }}
          animate={{ rotate: angle }}
          transition={{ type: 'spring', stiffness: 140, damping: 20 }}
          className="absolute bottom-2 left-1/2 h-16 w-1 origin-bottom -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)] sm:h-20"
        />
        <div className="absolute bottom-0 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border border-slate-600 bg-slate-200" />
      </div>
      <div className="mt-2 text-center font-lcd text-xl text-slate-900 sm:text-2xl">
        {value}
      </div>
    </div>
  )
}
