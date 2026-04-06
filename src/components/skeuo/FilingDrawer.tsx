import { motion } from 'framer-motion'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '../../lib/utils'

interface DrawerItem {
  label: string
  href: string
  icon: React.ReactNode
}

interface FilingDrawerProps {
  items: DrawerItem[]
}

export function FilingDrawer({ items }: FilingDrawerProps) {
  const location = useLocation()

  return (
    <nav className="space-y-2 overflow-x-hidden p-2 sm:space-y-3 sm:p-3">
      {items.map((item) => {
        const active = location.pathname === item.href || location.pathname.startsWith(`${item.href}/`)

        return (
          <motion.div
            key={item.href}
            whileHover={{ x: 3 }}
            transition={{ type: 'spring', stiffness: 240, damping: 18 }}
          >
            <Link
              to={item.href}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm font-semibold tracking-wide transition duration-200',
                'border-white/60 bg-leather-panel text-slate-800 shadow-skeuo',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glass-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
                'after:ml-auto after:h-4 after:w-8 after:rounded-full after:border after:border-white/70 after:bg-white/60',
                'min-w-0 text-left',
                active
                  ? 'translate-x-1 border-white/70 bg-leather-active text-slate-900 shadow-emboss'
                  : 'hover:bg-leather-hover hover:text-slate-900',
              )}
            >
              <span>{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </Link>
          </motion.div>
        )
      })}
    </nav>
  )
}
