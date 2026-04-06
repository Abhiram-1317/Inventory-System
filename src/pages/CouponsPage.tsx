import { useEffect, useState } from 'react'
import { TicketPercent } from 'lucide-react'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { PaperCard } from '../components/skeuo/PaperCard'
import { api } from '../lib/api'
import type { Coupon, CouponAnalytics, CouponRedemptionEntry } from '../types'

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return ''
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  const offsetMs = parsed.getTimezoneOffset() * 60_000
  return new Date(parsed.getTime() - offsetMs).toISOString().slice(0, 16)
}

function fromDatetimeLocalValue(value: string): string | null {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString()
}

type CouponLiveState = 'active' | 'inactive' | 'upcoming' | 'expired'

function getCouponLiveState(coupon: Coupon, now = new Date()): CouponLiveState {
  if (!coupon.is_active) return 'inactive'
  if (coupon.valid_from) {
    const start = new Date(coupon.valid_from)
    if (!Number.isNaN(start.getTime()) && now < start) return 'upcoming'
  }
  if (coupon.valid_to) {
    const end = new Date(coupon.valid_to)
    if (!Number.isNaN(end.getTime()) && now > end) return 'expired'
  }
  return 'active'
}

export function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null)
  const [historyCoupon, setHistoryCoupon] = useState<Coupon | null>(null)
  const [redemptions, setRedemptions] = useState<CouponRedemptionEntry[]>([])
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [discountType, setDiscountType] = useState<'fixed' | 'percent'>('fixed')
  const [discountValue, setDiscountValue] = useState(0)
  const [minOrderTotal, setMinOrderTotal] = useState(0)
  const [maxDiscount, setMaxDiscount] = useState<number | ''>('')
  const [usageLimit, setUsageLimit] = useState<number | ''>('')
  const [validFrom, setValidFrom] = useState('')
  const [validTo, setValidTo] = useState('')
  const [activeOnly, setActiveOnly] = useState(false)
  const [activeNowOnly, setActiveNowOnly] = useState(false)
  const [analytics, setAnalytics] = useState<CouponAnalytics | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  async function fetchCoupons(activeFilter: boolean) {
    return api.get<Coupon[]>(`/coupons${activeFilter ? '?active=true' : ''}`)
  }

  async function loadCoupons() {
    try {
      const rows = await fetchCoupons(activeOnly)
      setCoupons(rows)
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  async function loadAnalytics() {
    try {
      const payload = await api.get<CouponAnalytics>('/coupons/analytics')
      setAnalytics(payload)
    } catch {
      // Keep page usable even if analytics fails; status area already reports other actions.
      setAnalytics(null)
    }
  }

  const visibleCoupons = coupons.filter((coupon) => {
    if (!activeNowOnly) return true
    return getCouponLiveState(coupon) === 'active'
  })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const rows = await fetchCoupons(activeOnly)
        if (!cancelled) {
          setCoupons(rows)
        }
      } catch (error) {
        if (!cancelled) {
          setStatus((error as Error).message)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [activeOnly])

  function beginEdit(coupon: Coupon) {
    setSelectedCoupon(coupon)
    setCode(coupon.code)
    setName(coupon.name ?? '')
    setDiscountType(coupon.discount_type)
    setDiscountValue(coupon.discount_value)
    setMinOrderTotal(coupon.min_order_total)
    setMaxDiscount(coupon.max_discount ?? '')
    setUsageLimit(coupon.usage_limit ?? '')
    setValidFrom(toDatetimeLocalValue(coupon.valid_from))
    setValidTo(toDatetimeLocalValue(coupon.valid_to))
  }

  function resetForm() {
    setSelectedCoupon(null)
    setCode('')
    setName('')
    setDiscountType('fixed')
    setDiscountValue(0)
    setMinOrderTotal(0)
    setMaxDiscount('')
    setUsageLimit('')
    setValidFrom('')
    setValidTo('')
  }

  async function createCoupon() {
    const normalizedCode = code.trim().toUpperCase()
    if (!normalizedCode || discountValue <= 0) {
      setStatus('Code and positive discount value are required.')
      return
    }

    if (validFrom && validTo && new Date(validTo) < new Date(validFrom)) {
      setStatus('Validity end cannot be earlier than validity start.')
      return
    }

    setStatus('Creating coupon...')
    try {
      await api.post('/coupons', {
        code: normalizedCode,
        name: name.trim() || null,
        discount_type: discountType,
        discount_value: discountValue,
        min_order_total: minOrderTotal,
        max_discount: maxDiscount === '' ? null : Number(maxDiscount),
        usage_limit: usageLimit === '' ? null : Number(usageLimit),
        valid_from: fromDatetimeLocalValue(validFrom),
        valid_to: fromDatetimeLocalValue(validTo),
      })
      resetForm()
      await loadCoupons()
      await loadAnalytics()
      setStatus('Coupon created successfully.')
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  async function saveCouponEdits() {
    if (!selectedCoupon) return

    const normalizedCode = code.trim().toUpperCase()
    if (!normalizedCode || discountValue <= 0) {
      setStatus('Code and positive discount value are required.')
      return
    }

    if (validFrom && validTo && new Date(validTo) < new Date(validFrom)) {
      setStatus('Validity end cannot be earlier than validity start.')
      return
    }

    setStatus('Updating coupon...')
    try {
      await api.put(`/coupons/${selectedCoupon.id}`, {
        code: normalizedCode,
        name: name.trim() || null,
        discount_type: discountType,
        discount_value: discountValue,
        min_order_total: minOrderTotal,
        max_discount: maxDiscount === '' ? null : Number(maxDiscount),
        usage_limit: usageLimit === '' ? null : Number(usageLimit),
        valid_from: fromDatetimeLocalValue(validFrom),
        valid_to: fromDatetimeLocalValue(validTo),
      })
      await loadCoupons()
      await loadAnalytics()
      setStatus('Coupon updated successfully.')
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  async function toggleCouponActive(coupon: Coupon) {
    setStatus(`${coupon.is_active ? 'Deactivating' : 'Activating'} ${coupon.code}...`)
    try {
      await api.put(`/coupons/${coupon.id}`, { is_active: !coupon.is_active })
      await loadCoupons()
      await loadAnalytics()
      if (selectedCoupon?.id === coupon.id) {
        setSelectedCoupon({ ...selectedCoupon, is_active: !coupon.is_active })
      }
      setStatus(`Coupon ${coupon.code} ${coupon.is_active ? 'deactivated' : 'activated'}.`)
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  async function loadRedemptions(coupon: Coupon) {
    setStatus(`Loading redemption history for ${coupon.code}...`)
    try {
      const rows = await api.get<CouponRedemptionEntry[]>(`/coupons/${coupon.id}/redemptions`)
      setHistoryCoupon(coupon)
      setRedemptions(rows)
      setStatus(`Loaded ${rows.length} redemption record(s) for ${coupon.code}.`)
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  async function deleteCoupon(coupon: Coupon) {
    const confirmed = window.confirm(`Delete coupon ${coupon.code}? This cannot be undone.`)
    if (!confirmed) return

    setStatus(`Deleting ${coupon.code}...`)
    try {
      await api.delete(`/coupons/${coupon.id}`)
      if (selectedCoupon?.id === coupon.id) {
        resetForm()
      }
      if (historyCoupon?.id === coupon.id) {
        setHistoryCoupon(null)
        setRedemptions([])
      }
      await loadCoupons()
      await loadAnalytics()
      setStatus(`Coupon ${coupon.code} deleted successfully.`)
    } catch (error) {
      setStatus((error as Error).message)
    }
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const payload = await api.get<CouponAnalytics>('/coupons/analytics')
        if (!cancelled) {
          setAnalytics(payload)
        }
      } catch {
        if (!cancelled) {
          setAnalytics(null)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="space-y-4">
      <PaperCard texture="parchment" elevation={4}>
        <div className="mb-3 flex items-start gap-2 sm:items-center">
          <TicketPercent size={18} className="text-slate-800" />
          <h2 className="font-title text-2xl text-slate-900">{selectedCoupon ? `Edit ${selectedCoupon.code}` : 'Coupon Manager'}</h2>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percent')} className="rounded-md border border-white/70 bg-white/80 px-2 py-1">
            <option value="fixed">Fixed</option>
            <option value="percent">Percent</option>
          </select>
          <input type="number" value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value || 0))} placeholder="Discount value" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          <input type="number" value={minOrderTotal} onChange={(e) => setMinOrderTotal(Number(e.target.value || 0))} placeholder="Min order total" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          <input type="number" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value === '' ? '' : Number(e.target.value || 0))} placeholder="Max discount (optional)" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          <input type="number" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value === '' ? '' : Number(e.target.value || 0))} placeholder="Usage limit (optional)" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          <label className="flex flex-col gap-1 rounded-md border border-white/70 bg-white/80 px-2 py-1 text-xs text-slate-700">
            Valid from
            <input type="datetime-local" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900" />
          </label>
          <label className="flex flex-col gap-1 rounded-md border border-white/70 bg-white/80 px-2 py-1 text-xs text-slate-700">
            Valid to
            <input type="datetime-local" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900" />
          </label>
        </div>
        <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
          <LeatherButton variant="gold" className="w-full sm:w-auto" onClick={selectedCoupon ? saveCouponEdits : createCoupon}>{selectedCoupon ? 'Save Changes' : 'Create Coupon'}</LeatherButton>
          {selectedCoupon ? <LeatherButton variant="chrome" className="w-full sm:w-auto" onClick={resetForm}>Cancel Edit</LeatherButton> : null}
        </div>
      </PaperCard>

      <PaperCard texture="lined" elevation={3}>
        <h3 className="mb-3 font-title text-xl text-slate-900">Coupon Analytics</h3>
        {analytics ? (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
              <div className="rounded-md border border-slate-300 bg-white/70 px-3 py-2 text-sm"><div className="text-slate-500">Total</div><div className="text-lg font-semibold text-slate-900">{analytics.counts.total}</div></div>
              <div className="rounded-md border border-emerald-300 bg-emerald-50/80 px-3 py-2 text-sm"><div className="text-emerald-700">Active Now</div><div className="text-lg font-semibold text-emerald-900">{analytics.counts.active_now}</div></div>
              <div className="rounded-md border border-amber-300 bg-amber-50/80 px-3 py-2 text-sm"><div className="text-amber-700">Upcoming</div><div className="text-lg font-semibold text-amber-900">{analytics.counts.upcoming}</div></div>
              <div className="rounded-md border border-rose-300 bg-rose-50/80 px-3 py-2 text-sm"><div className="text-rose-700">Expired</div><div className="text-lg font-semibold text-rose-900">{analytics.counts.expired}</div></div>
              <div className="rounded-md border border-slate-300 bg-slate-50/80 px-3 py-2 text-sm"><div className="text-slate-500">Inactive</div><div className="text-lg font-semibold text-slate-900">{analytics.counts.inactive}</div></div>
              <div className="rounded-md border border-sky-300 bg-sky-50/80 px-3 py-2 text-sm"><div className="text-sky-700">Discount Given</div><div className="text-lg font-semibold text-sky-900">{analytics.discount_given_total.toFixed(2)}</div></div>
            </div>
            <div className="rounded-md border border-white/70 bg-white/70 p-2">
              <div className="mb-2 text-sm font-semibold text-slate-800">Top Coupons by Discount Given</div>
              <div className="overflow-auto">
                <table className="min-w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-700">
                      <th className="p-2">Code</th>
                      <th className="p-2">Redemptions</th>
                      <th className="p-2">Discount Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.top_coupons.map((item) => (
                      <tr key={item.coupon_id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                        <td className="p-2 font-semibold">{item.code}</td>
                        <td className="p-2">{item.redemptions}</td>
                        <td className="p-2">{item.discount_total.toFixed(2)}</td>
                      </tr>
                    ))}
                    {analytics.top_coupons.length === 0 ? (
                      <tr>
                        <td className="p-2 text-slate-600" colSpan={3}>No coupon redemptions yet.</td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-slate-600">Analytics unavailable.</div>
        )}
      </PaperCard>

      <PaperCard texture="lined" elevation={3}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h3 className="font-title text-xl text-slate-900">Existing Coupons</h3>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={activeOnly} onChange={(e) => setActiveOnly(e.target.checked)} />
              Active flag only
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={activeNowOnly} onChange={(e) => setActiveNowOnly(e.target.checked)} />
              Active now
            </label>
          </div>
        </div>
        <div className="mt-3 hidden overflow-auto md:block">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-slate-700">
                <th className="p-2">Code</th>
                <th className="p-2">Type</th>
                <th className="p-2">Value</th>
                <th className="p-2">Min Total</th>
                <th className="p-2">Used</th>
                <th className="p-2">Limit</th>
                <th className="p-2">Validity</th>
                <th className="p-2">Now</th>
                <th className="p-2">Active</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleCoupons.map((coupon) => {
                const state = getCouponLiveState(coupon)
                const stateLabel =
                  state === 'active' ? 'Active' : state === 'upcoming' ? 'Upcoming' : state === 'expired' ? 'Expired' : 'Inactive'
                const stateClass =
                  state === 'active'
                    ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                    : state === 'upcoming'
                      ? 'border-amber-300 bg-amber-100 text-amber-900'
                      : state === 'expired'
                        ? 'border-rose-300 bg-rose-100 text-rose-900'
                        : 'border-slate-300 bg-slate-100 text-slate-800'

                return (
                  <tr key={coupon.id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                    <td className="p-2 font-semibold">{coupon.code}</td>
                    <td className="p-2">{coupon.discount_type}</td>
                    <td className="p-2">{coupon.discount_value}</td>
                    <td className="p-2">{coupon.min_order_total}</td>
                    <td className="p-2">{coupon.used_count}</td>
                    <td className="p-2">{coupon.usage_limit ?? '∞'}</td>
                    <td className="p-2 text-xs">
                      {coupon.valid_from ? new Date(coupon.valid_from).toLocaleString() : 'Any time'}
                      {' - '}
                      {coupon.valid_to ? new Date(coupon.valid_to).toLocaleString() : 'No expiry'}
                    </td>
                    <td className="p-2">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${stateClass}`}>{stateLabel}</span>
                    </td>
                    <td className="p-2">{coupon.is_active ? 'Yes' : 'No'}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => beginEdit(coupon)}>Edit</button>
                        <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => toggleCouponActive(coupon)}>{coupon.is_active ? 'Deactivate' : 'Activate'}</button>
                        <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => loadRedemptions(coupon)}>History</button>
                        <button type="button" className="rounded border border-rose-300 bg-rose-50 px-2 py-1 text-xs text-rose-700" onClick={() => deleteCoupon(coupon)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {visibleCoupons.length === 0 ? (
                <tr>
                  <td className="p-2 text-slate-600" colSpan={10}>No coupons match current filters.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="mt-3 space-y-2 md:hidden">
          {visibleCoupons.map((coupon) => {
            const state = getCouponLiveState(coupon)
            const stateLabel =
              state === 'active' ? 'Active' : state === 'upcoming' ? 'Upcoming' : state === 'expired' ? 'Expired' : 'Inactive'

            return (
              <div key={coupon.id} className="rounded-lg border border-white/70 bg-white/70 p-3 text-sm text-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{coupon.code}</p>
                    <p className="text-xs text-slate-600">{coupon.discount_type} • {coupon.discount_value}</p>
                  </div>
                  <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs">{stateLabel}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">Used {coupon.used_count} / {coupon.usage_limit ?? '∞'} • Active: {coupon.is_active ? 'Yes' : 'No'}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => beginEdit(coupon)}>Edit</button>
                  <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => toggleCouponActive(coupon)}>{coupon.is_active ? 'Deactivate' : 'Activate'}</button>
                  <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => loadRedemptions(coupon)}>History</button>
                  <button type="button" className="rounded border border-rose-300 bg-rose-50 px-2 py-1 text-xs text-rose-700" onClick={() => deleteCoupon(coupon)}>Delete</button>
                </div>
              </div>
            )
          })}
          {visibleCoupons.length === 0 ? <p className="text-sm text-slate-600">No coupons match current filters.</p> : null}
        </div>
      </PaperCard>

      {historyCoupon ? (
        <PaperCard texture="lined" elevation={3}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className="font-title text-xl text-slate-900">Redemption History: {historyCoupon.code}</h3>
            <button type="button" className="rounded border border-slate-300 bg-white/80 px-2 py-1 text-xs" onClick={() => { setHistoryCoupon(null); setRedemptions([]) }}>Close</button>
          </div>
          <div className="overflow-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-300 text-slate-700">
                  <th className="p-2">Invoice</th>
                  <th className="p-2">Discount Applied</th>
                  <th className="p-2">Redeemed At</th>
                </tr>
              </thead>
              <tbody>
                {redemptions.map((row) => (
                  <tr key={row.id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                    <td className="p-2 font-semibold">{row.invoice_number}</td>
                    <td className="p-2">{row.discount_applied}</td>
                    <td className="p-2">{new Date(row.created_at).toLocaleString()}</td>
                  </tr>
                ))}
                {redemptions.length === 0 ? (
                  <tr>
                    <td className="p-2 text-slate-600" colSpan={3}>No redemptions yet.</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </PaperCard>
      ) : null}

      {status ? <div className="rounded-lg border border-sky-200 bg-sky-50/90 px-3 py-2 text-sm text-sky-800">{status}</div> : null}
    </div>
  )
}
