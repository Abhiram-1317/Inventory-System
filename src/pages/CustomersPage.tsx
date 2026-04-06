import { useEffect, useMemo, useState } from 'react'
import { Search, UserRound } from 'lucide-react'
import { PaperCard } from '../components/skeuo/PaperCard'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { api } from '../lib/api'
import { toCurrency } from '../lib/utils'
import { useAuthStore } from '../stores/useAuthStore'
import type { Customer, CustomerHistory } from '../types'

export function CustomersPage() {
  const profile = useAuthStore((state) => state.profile)
  const [query, setQuery] = useState('')
  const [tierFilter, setTierFilter] = useState<'all' | 'bronze' | 'silver' | 'gold' | 'platinum'>('all')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [history, setHistory] = useState<CustomerHistory | null>(null)
  const [adjustPoints, setAdjustPoints] = useState(0)
  const [adjustReason, setAdjustReason] = useState('manual_adjustment')
  const [status, setStatus] = useState<string | null>(null)

  const canAdjustPoints = useMemo(() => profile?.role === 'admin' || profile?.role === 'manager', [profile?.role])

  async function fetchCustomers(q = '', tier = tierFilter) {
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (tier !== 'all') params.set('tier', tier)
      const rows = await api.get<Customer[]>(`/customers${params.toString() ? `?${params.toString()}` : ''}`)
      setCustomers(rows)
      if (rows.length === 0) {
        setSelectedCustomer(null)
        setHistory(null)
      }
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  async function openCustomer(customer: Customer) {
    setSelectedCustomer(customer)
    setStatus('Loading customer history...')
    try {
      const details = await api.get<CustomerHistory>(`/customers/${customer.id}/history`)
      setHistory(details)
      setStatus(null)
    } catch (error) {
      setHistory(null)
      setStatus((error as Error).message)
    }
  }

  async function applyPointsAdjustment() {
    if (!selectedCustomer || adjustPoints === 0 || !canAdjustPoints) return
    setStatus('Applying loyalty adjustment...')
    try {
      const updated = await api.post<Customer>(`/customers/${selectedCustomer.id}/points-adjust`, {
        points_delta: adjustPoints,
        reason: adjustReason.trim() || 'manual_adjustment',
      })
      setSelectedCustomer(updated)
      setAdjustPoints(0)
      const refreshed = await api.get<CustomerHistory>(`/customers/${updated.id}/history`)
      setHistory(refreshed)
      setCustomers((prev) => prev.map((row) => (row.id === updated.id ? updated : row)))
      setStatus('Points adjusted successfully.')
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  useEffect(() => {
    fetchCustomers().catch(() => undefined)
  }, [tierFilter])

  return (
    <div className="space-y-4">
      <PaperCard texture="parchment" elevation={4}>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-title text-2xl text-slate-900">Customers & Loyalty</h2>
          <span className="rounded-full border border-white/70 bg-white/70 px-3 py-1 text-xs font-semibold text-slate-800">
            {customers.length} Customers
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto]">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or phone"
            className="w-full rounded-lg border border-white/70 bg-white/70 px-3 py-2 text-sm text-slate-900"
          />
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as 'all' | 'bronze' | 'silver' | 'gold' | 'platinum')}
            className="w-full rounded-lg border border-white/70 bg-white/70 px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">All tiers</option>
            <option value="bronze">Bronze</option>
            <option value="silver">Silver</option>
            <option value="gold">Gold</option>
            <option value="platinum">Platinum</option>
          </select>
          <LeatherButton variant="chrome" className="inline-flex w-full items-center justify-center gap-2 lg:w-auto" onClick={() => fetchCustomers(query, tierFilter)}>
            <Search size={14} /> Search
          </LeatherButton>
        </div>
      </PaperCard>

      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        <PaperCard texture="lined" elevation={3}>
          <h3 className="mb-3 font-title text-xl text-slate-900">Customer List</h3>
          <div className="space-y-2">
            {customers.map((customer) => (
              <button
                key={customer.id}
                onClick={() => openCustomer(customer)}
                className="flex w-full flex-col items-start gap-2 rounded-lg border border-white/70 bg-white/65 p-3 text-left sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">{customer.name || 'Guest Customer'}</p>
                  <p className="text-xs text-slate-700">{customer.phone}</p>
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-600">Tier: {customer.loyalty_tier}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-600">Points</p>
                  <p className="font-lcd text-lg text-emerald-700">{customer.loyalty_points}</p>
                </div>
              </button>
            ))}
            {customers.length === 0 ? <p className="text-sm text-slate-600">No customers found.</p> : null}
          </div>
        </PaperCard>

        <PaperCard texture="graph" elevation={3}>
          <h3 className="mb-3 flex items-center gap-2 font-title text-xl text-slate-900">
            <UserRound size={16} /> Customer Detail
          </h3>

          {!selectedCustomer || !history ? <p className="text-sm text-slate-600">Select a customer to view history.</p> : (
            <div className="space-y-4">
              <div className="rounded-lg border border-white/70 bg-white/70 p-3">
                <p className="text-sm font-semibold text-slate-900">{history.customer.name || 'Guest Customer'}</p>
                <p className="text-xs text-slate-700">{history.customer.phone}</p>
                <p className="mt-1 text-sm text-emerald-700">Current Points: {history.customer.loyalty_points}</p>
                <p className="text-xs uppercase tracking-[0.16em] text-slate-600">Tier: {history.customer.loyalty_tier}</p>
              </div>

              {canAdjustPoints ? (
                <div className="rounded-lg border border-white/70 bg-white/70 p-3">
                  <p className="mb-2 text-xs uppercase tracking-[0.16em] text-slate-600">Manual Points Adjustment</p>
                  <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                    <input
                      type="number"
                      value={adjustPoints}
                      onChange={(e) => setAdjustPoints(Number(e.target.value || 0))}
                      className="rounded-md border border-white/70 bg-white/80 px-2 py-1"
                      placeholder="Points delta (+/-)"
                    />
                    <input
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      className="rounded-md border border-white/70 bg-white/80 px-2 py-1"
                      placeholder="Reason"
                    />
                    <LeatherButton variant="gold" size="sm" onClick={applyPointsAdjustment} disabled={adjustPoints === 0}>
                      Apply
                    </LeatherButton>
                  </div>
                </div>
              ) : null}

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-900">Loyalty Ledger</p>
                <div className="max-h-[220px] space-y-2 overflow-y-auto">
                  {history.loyalty_ledger.map((entry) => (
                    <div key={entry.id} className="rounded-md border border-white/70 bg-white/75 px-2 py-1 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-800">{entry.reason.replaceAll('_', ' ')}</span>
                        <span className={entry.points_delta >= 0 ? 'font-lcd text-emerald-700' : 'font-lcd text-rose-700'}>
                          {entry.points_delta >= 0 ? '+' : ''}{entry.points_delta}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{entry.invoice_number || 'No invoice'} • {new Date(entry.created_at).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-900">Recent Sales</p>
                <div className="max-h-[200px] space-y-2 overflow-y-auto">
                  {history.sales.map((sale) => (
                    <div key={sale.id} className="rounded-md border border-white/70 bg-white/75 px-2 py-1 text-sm text-slate-800">
                      <div className="flex items-center justify-between">
                        <span>{sale.invoice_number}</span>
                        <span className="font-lcd">{toCurrency(sale.total_amount)}</span>
                      </div>
                      <p className="text-xs text-slate-600">{new Date(sale.created_at).toLocaleString()} • {sale.items.length} items</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </PaperCard>
      </div>

      {status ? <div className="rounded-lg border border-sky-200 bg-sky-50/90 px-3 py-2 text-sm text-sky-800">{status}</div> : null}
    </div>
  )
}
