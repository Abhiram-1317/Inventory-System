import { motion } from 'framer-motion'
import { cn } from '../../lib/utils'

interface RealisticSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export function RealisticSwitch({ checked, onChange, label }: RealisticSwitchProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-3 text-sm font-medium text-slate-800"
    >
      <span>{label}</span>
      <span
        className={cn(
          'relative h-7 w-14 rounded-full border border-white/70 p-1 shadow-[0_8px_16px_rgba(8,31,54,0.2),inset_0_1px_0_rgba(255,255,255,0.65)]',
          checked ? 'bg-sky-400/60' : 'bg-white/40',
        )}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          className="block h-5 w-5 rounded-full border border-white/80 bg-gradient-to-b from-white to-sky-100 shadow-[0_2px_8px_rgba(4,36,64,0.28)]"
          style={{ x: checked ? 28 : 0 }}
        />
      </span>
    </button>
  )
}
