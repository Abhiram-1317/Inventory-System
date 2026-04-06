import type { HTMLMotionProps } from 'framer-motion'
import { motion } from 'framer-motion'
import { cn } from '../../lib/utils'

type Variant = 'chrome' | 'gold' | 'wood'
type Size = 'sm' | 'md' | 'lg'

interface LeatherButtonProps extends HTMLMotionProps<'button'> {
  variant?: Variant
  size?: Size
}

const variantClass: Record<Variant, string> = {
  chrome: 'bg-chrome text-slate-900 border-white/60',
  gold: 'bg-gold text-slate-900 border-white/60',
  wood: 'bg-wood text-slate-900 border-white/60',
}

const sizeClass: Record<Size, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-sm',
  md: 'min-h-10 px-4 py-2 text-sm sm:px-5 sm:text-base',
  lg: 'min-h-11 px-5 py-2.5 text-base sm:px-7 sm:text-lg',
}

export function LeatherButton({
  className,
  children,
  variant = 'chrome',
  size = 'md',
  ...props
}: LeatherButtonProps) {
  return (
    <motion.button
      whileHover={{ y: -1, scale: 1.01 }}
      whileTap={{ y: 2, scale: 0.995 }}
      className={cn(
        'relative overflow-hidden rounded-xl border font-semibold tracking-[0.01em] shadow-skeuo transition-transform duration-200',
        'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glass-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
        'disabled:cursor-not-allowed disabled:opacity-60',
        'before:absolute before:inset-x-2 before:top-1 before:h-1/3 before:rounded-full before:bg-white/45 before:blur-sm',
        'active:translate-y-[1px] active:shadow-none',
        variantClass[variant],
        sizeClass[size],
        className,
      )}
      {...props}
    >
      {children}
    </motion.button>
  )
}
