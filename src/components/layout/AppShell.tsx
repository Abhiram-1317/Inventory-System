import { BarChart3, Boxes, ClipboardPlus, LayoutDashboard, LogOut, Menu, ReceiptText, ShoppingCart, Ticket, TicketPercent, Users, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { FilingDrawer } from '../skeuo/FilingDrawer'
import { useAuthStore } from '../../stores/useAuthStore'
import { StockTicker } from './StockTicker'

const items = [
  { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard size={16} /> },
  { label: 'Inventory', href: '/inventory', icon: <Boxes size={16} /> },
  { label: 'Customers', href: '/customers', icon: <Users size={16} /> },
  { label: 'Coupons', href: '/coupons', icon: <TicketPercent size={16} /> },
  { label: 'Point of Sale', href: '/pos', icon: <ShoppingCart size={16} /> },
  { label: 'Add Product', href: '/products/new', icon: <ClipboardPlus size={16} /> },
  { label: 'Labels', href: '/labels', icon: <Ticket size={16} /> },
  { label: 'Purchases', href: '/purchases', icon: <ReceiptText size={16} /> },
  { label: 'Reports', href: '/reports', icon: <BarChart3 size={16} /> },
]

export function AppShell() {
  const profile = useAuthStore((state) => state.profile)
  const logout = useAuthStore((state) => state.logout)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  return (
    <div className="grid min-h-screen w-full max-w-full grid-cols-1 overflow-x-hidden md:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="leather-sidebar overflow-x-hidden p-3 md:p-4">
        <div className="mb-3 flex items-center justify-between md:hidden">
          <h1 className="heading-section font-title tracking-wide text-slate-900">Aqua Ledger</h1>
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-white/60 bg-white/60 p-2 text-slate-900 shadow-skeuo"
            aria-label="Toggle navigation"
          >
            {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>

        <div className="rounded-2xl bg-leather-panel p-4 shadow-skeuo">
          <h1 className="heading-hero font-title tracking-wide text-slate-900">Aqua Ledger</h1>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-700">Smart Inventory Suite</p>
        </div>

        <div className={`mt-4 rounded-2xl bg-leather-panel/90 shadow-skeuo ${mobileNavOpen ? 'block' : 'hidden md:block'}`}>
          <FilingDrawer items={items} />
        </div>

        <div className={`mt-4 rounded-2xl bg-leather-panel p-4 text-xs text-slate-800 shadow-skeuo ${mobileNavOpen ? 'block' : 'hidden md:block'}`}>
          <div className="mb-2 flex items-center gap-2 font-semibold uppercase tracking-[0.2em]">
            <Boxes size={14} /> Signed In
          </div>
          <div>{profile?.full_name}</div>
          <div className="mt-1 uppercase text-slate-600">{profile?.role}</div>
        </div>

        <button
          onClick={() => logout()}
          className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/60 bg-gold px-4 py-2 text-sm font-semibold text-slate-900 shadow-skeuo transition duration-200 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glass-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent active:translate-y-[1px] ${mobileNavOpen ? 'inline-flex' : 'hidden md:inline-flex'}`}
        >
          <LogOut size={14} /> Sign Out
        </button>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col overflow-x-hidden bg-wood-desktop">
        <header className="wood-header flex flex-col gap-2 px-4 py-3 text-slate-900 shadow-skeuo sm:flex-row sm:items-center sm:justify-between md:px-8">
          <div>
            <h2 className="heading-section font-title">Operations Dashboard</h2>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-700">Live view of stock, sales, and alerts</p>
          </div>
          <NavLink
            to="/pos"
            className="w-full rounded-xl border border-white/60 bg-chrome px-3 py-2 text-center text-sm font-semibold text-slate-900 shadow-skeuo transition duration-200 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glass-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent sm:w-auto"
          >
            Open Register
          </NavLink>
        </header>
        <main className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-8">
          <Outlet />
        </main>
        <StockTicker />
      </div>
    </div>
  )
}
