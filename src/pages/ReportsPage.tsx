import { useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { PaperCard } from '../components/skeuo/PaperCard'
import { SalesChart } from '../components/charts/SalesChart'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { api } from '../lib/api'
import { toCurrency } from '../lib/utils'
import { useInventoryStore } from '../stores/useInventoryStore'
import type { ExpiryAlert, ProfitSummary } from '../types'

export function ReportsPage() {
  const products = useInventoryStore((state) => state.products)
  const [profitSummary, setProfitSummary] = useState<ProfitSummary | null>(null)
  const [expiryAlerts, setExpiryAlerts] = useState<ExpiryAlert[]>([])

  const data = useMemo(
    () =>
      products.slice(0, 7).map((product) => ({
        name: product.name.slice(0, 10),
        value: Number((product.selling_price * product.stock_quantity).toFixed(2)),
      })),
    [products],
  )

  useEffect(() => {
    api.get<ProfitSummary>('/reports/profit')
      .then(setProfitSummary)
      .catch(() => setProfitSummary(null))

    api.get<ExpiryAlert[]>('/alerts/expiry?days=30')
      .then(setExpiryAlerts)
      .catch(() => setExpiryAlerts([]))
  }, [])

  return (
    <div className="space-y-4">
      {profitSummary ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <PaperCard texture="parchment" elevation={4}>
            <p className="text-xs uppercase tracking-[0.16em] text-slate-600">Revenue</p>
            <p className="mt-1 font-lcd text-2xl text-slate-900">{toCurrency(profitSummary.totals.revenue)}</p>
          </PaperCard>
          <PaperCard texture="parchment" elevation={4}>
            <p className="text-xs uppercase tracking-[0.16em] text-slate-600">Cost</p>
            <p className="mt-1 font-lcd text-2xl text-slate-900">{toCurrency(profitSummary.totals.cost)}</p>
          </PaperCard>
          <PaperCard texture="parchment" elevation={4}>
            <p className="text-xs uppercase tracking-[0.16em] text-slate-600">Gross Profit</p>
            <p className="mt-1 font-lcd text-2xl text-emerald-700">{toCurrency(profitSummary.totals.profit)}</p>
          </PaperCard>
          <PaperCard texture="parchment" elevation={4}>
            <p className="text-xs uppercase tracking-[0.16em] text-slate-600">Margin</p>
            <p className="mt-1 font-lcd text-2xl text-sky-700">{profitSummary.totals.margin_percent}%</p>
          </PaperCard>
        </section>
      ) : null}

      <PaperCard texture="parchment" elevation={5} className="page-curl">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="heading-hero font-title text-slate-900">Ledger Analytics</h2>
          <LeatherButton variant="chrome" className="inline-flex w-full items-center justify-center gap-2 sm:w-auto">
            <Download size={16} /> Export
          </LeatherButton>
        </div>
        <SalesChart data={data} />
      </PaperCard>

      <PaperCard texture="lined" elevation={3}>
        <h3 className="heading-section font-title text-slate-900">Inventory Ledger Table</h3>
        <div className="mt-4 hidden overflow-auto md:block">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-slate-700">
                <th className="p-2">Name</th>
                <th className="p-2">SKU</th>
                <th className="p-2">Stock</th>
                <th className="p-2">Price</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                  <td className="p-2">{product.name}</td>
                  <td className="p-2">{product.sku}</td>
                  <td className="p-2 font-lcd">{product.stock_quantity}</td>
                  <td className="p-2 font-lcd">{product.selling_price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 space-y-2 md:hidden">
          {products.map((product) => (
            <div key={product.id} className="rounded-lg border border-white/70 bg-white/70 p-3 text-sm text-slate-800">
              <p className="font-semibold text-slate-900">{product.name}</p>
              <p className="text-xs text-slate-600">SKU: {product.sku}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-lcd">Stock {product.stock_quantity}</span>
                <span className="font-lcd">{toCurrency(product.selling_price)}</span>
              </div>
            </div>
          ))}
        </div>
      </PaperCard>

      {profitSummary ? (
        <PaperCard texture="lined" elevation={3}>
          <h3 className="heading-section font-title text-slate-900">Product Performance</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold text-emerald-700">Best Performers</p>
              <ul className="space-y-1 text-sm text-slate-800">
                {profitSummary.performers.best.slice(0, 5).map((row) => (
                  <li key={row.product_id} className="flex items-center justify-between">
                    <span>{row.name}</span>
                    <span className="font-lcd">{toCurrency(row.profit)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-rose-700">Dead Stock Signals</p>
              <ul className="space-y-1 text-sm text-slate-800">
                {profitSummary.performers.dead_stock.slice(0, 5).map((row) => (
                  <li key={row.product_id} className="flex items-center justify-between">
                    <span>{row.name}</span>
                    <span className="font-lcd">stock {row.stock_quantity}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </PaperCard>
      ) : null}

      <PaperCard texture="graph" elevation={3}>
        <h3 className="heading-section font-title text-slate-900">Expiry Alerts & Discount Suggestions</h3>
        <div className="mt-4 hidden overflow-auto md:block">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-slate-700">
                <th className="p-2">Product</th>
                <th className="p-2">Batch</th>
                <th className="p-2">Expiry</th>
                <th className="p-2">Days Left</th>
                <th className="p-2">Qty</th>
                <th className="p-2">Suggested Discount</th>
              </tr>
            </thead>
            <tbody>
              {expiryAlerts.map((row) => (
                <tr key={row.id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                  <td className="p-2">{row.product_name}</td>
                  <td className="p-2">{row.batch_code || 'N/A'}</td>
                  <td className="p-2 font-lcd">{row.expiry_date || 'N/A'}</td>
                  <td className="p-2 font-lcd">{row.days_left}</td>
                  <td className="p-2 font-lcd">{row.quantity_available}</td>
                  <td className="p-2 font-lcd text-amber-700">{row.suggested_discount_percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 space-y-2 md:hidden">
          {expiryAlerts.map((row) => (
            <div key={row.id} className="rounded-lg border border-white/70 bg-white/70 p-3 text-sm text-slate-800">
              <p className="font-semibold text-slate-900">{row.product_name}</p>
              <p className="text-xs text-slate-600">Batch: {row.batch_code || 'N/A'} | Expiry: {row.expiry_date || 'N/A'}</p>
              <div className="mt-2 flex items-center justify-between font-lcd text-xs">
                <span>Days {row.days_left}</span>
                <span>Qty {row.quantity_available}</span>
                <span className="text-amber-700">{row.suggested_discount_percent}%</span>
              </div>
            </div>
          ))}
        </div>
      </PaperCard>
    </div>
  )
}
