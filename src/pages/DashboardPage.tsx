import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertOctagon, ArrowRight, Box, PackageOpen, TrendingUp, Wallet } from 'lucide-react'
import { PaperCard } from '../components/skeuo/PaperCard'
import { LCDDisplay } from '../components/skeuo/LCDDisplay'
import { GaugeMeter } from '../components/skeuo/GaugeMeter'
import { BoltBadge } from '../components/skeuo/BoltBadge'
import { useInventoryStore } from '../stores/useInventoryStore'
import { toCurrency } from '../lib/utils'

export function DashboardPage() {
  const products = useInventoryStore((state) => state.products)

  const stats = useMemo(() => {
    const totalStockValue = products.reduce((sum, p) => sum + p.selling_price * p.stock_quantity, 0)
    const lowStock = products.filter((p) => p.stock_quantity <= p.reorder_level)
    const totalUnits = products.reduce((sum, p) => sum + p.stock_quantity, 0)
    const categories = new Set(products.map((p) => p.category).filter(Boolean)).size
    const avgUnitValue = totalUnits > 0 ? totalStockValue / totalUnits : 0
    return { totalStockValue, lowStock, totalUnits, categories, avgUnitValue }
  }, [products])

  const topStockValue = useMemo(() => {
    return [...products]
      .sort((a, b) => b.selling_price * b.stock_quantity - a.selling_price * a.stock_quantity)
      .slice(0, 5)
  }, [products])

  const criticalLowStock = stats.lowStock
    .slice()
    .sort((a, b) => (a.stock_quantity - a.reorder_level) - (b.stock_quantity - b.reorder_level))
    .slice(0, 6)

  return (
    <div className="space-y-4 sm:space-y-6">
      <PaperCard texture="graph" elevation={5} className="overflow-hidden">
        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-600">Operations Command Center</p>
            <h1 className="heading-hero mt-1 font-title text-slate-900">Inventory Performance Dashboard</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-700">
              Real-time snapshot of stock health, inventory valuation, and restock pressure across your catalog.
            </p>

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-white/70 bg-white/70 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-600">Products</p>
                <p className="font-lcd text-xl text-slate-900">{products.length}</p>
              </div>
              <div className="rounded-lg border border-white/70 bg-white/70 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-600">Categories</p>
                <p className="font-lcd text-xl text-slate-900">{stats.categories}</p>
              </div>
              <div className="rounded-lg border border-white/70 bg-white/70 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-600">Avg Unit Value</p>
                <p className="font-lcd text-xl text-slate-900">{toCurrency(stats.avgUnitValue)}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/70 bg-white/60 p-3">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-600">Quick Actions</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Link
                to="/pos"
                className="inline-flex items-center justify-between rounded-lg border border-white/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                Open POS <ArrowRight size={14} />
              </Link>
              <Link
                to="/inventory"
                className="inline-flex items-center justify-between rounded-lg border border-white/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                Manage Inventory <ArrowRight size={14} />
              </Link>
              <Link
                to="/purchases"
                className="inline-flex items-center justify-between rounded-lg border border-white/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                Purchase Orders <ArrowRight size={14} />
              </Link>
              <Link
                to="/reports"
                className="inline-flex items-center justify-between rounded-lg border border-white/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                View Reports <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </PaperCard>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <PaperCard texture="parchment" elevation={4}>
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
            <Wallet size={16} /> Inventory Value
          </div>
          <LCDDisplay value={toCurrency(stats.totalStockValue)} color="green" />
        </PaperCard>

        <PaperCard texture="lined" elevation={4}>
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
            <AlertOctagon size={16} /> Low Stock Alerts
          </div>
          <div className="space-y-2">
            <BoltBadge status={stats.lowStock.length > 0 ? 'warning' : 'ok'} text={`${stats.lowStock.length} Items`} />
          </div>
        </PaperCard>

        <PaperCard texture="graph" elevation={4}>
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
            <PackageOpen size={16} /> Inventory Status
          </div>
          <LCDDisplay value={`${stats.totalUnits} UNITS`} color="amber" />
        </PaperCard>

        <PaperCard texture="parchment" elevation={4}>
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-800">
            <TrendingUp size={16} /> Health Score
          </div>
          <LCDDisplay value={`${Math.max(0, 100 - Math.min(100, stats.lowStock.length * 4))}%`} color="green" />
        </PaperCard>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <GaugeMeter label="Shelf Utilization" value={Math.min(100, Math.round(stats.totalUnits / 10))} />
        <GaugeMeter label="Reorder Pressure" value={Math.min(100, stats.lowStock.length * 8)} className="bg-copper-panel" />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <PaperCard texture="lined" elevation={3}>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="heading-section font-title text-slate-900">Critical Reorder Queue</h3>
            <Link
              to="/inventory"
              className="rounded-md border border-white/60 bg-white/55 px-3 py-1 text-center text-xs font-semibold uppercase tracking-[0.14em] text-slate-900"
            >
              Open Inventory
            </Link>
          </div>

          {criticalLowStock.length === 0 ? (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50/85 p-3 text-sm font-semibold text-emerald-800">
              All products are above reorder level.
            </div>
          ) : (
            <div className="space-y-2">
              {criticalLowStock.map((product) => (
                <div
                  key={product.id}
                  className="rounded-lg border border-rose-300 bg-rose-50/80 p-3 text-sm text-rose-900"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <p className="font-semibold">{product.name}</p>
                    <p className="font-lcd text-sm">Stock {product.stock_quantity} / Reorder {product.reorder_level}</p>
                  </div>
                  <p className="mt-1 text-xs text-rose-700">SKU: {product.sku}</p>
                </div>
              ))}
            </div>
          )}
        </PaperCard>

        <PaperCard texture="graph" elevation={3}>
          <h3 className="heading-section font-title text-slate-900">Top Stock Value Products</h3>
          <p className="mt-1 text-xs text-slate-600">Highest value items based on price × current stock.</p>

          <div className="mt-3 space-y-2">
            {topStockValue.map((product) => (
              <div
                key={product.id}
                className="rounded-lg border border-white/70 bg-white/70 p-3 text-sm text-slate-800"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{product.name}</p>
                    <p className="text-xs text-slate-600">{product.sku}</p>
                  </div>
                  <p className="font-lcd text-sm text-sky-800">{toCurrency(product.selling_price * product.stock_quantity)}</p>
                </div>
                <div className="mt-2 h-2 rounded bg-slate-200">
                  <div
                    className="h-2 rounded bg-sky-500"
                    style={{
                      width: `${Math.max(
                        10,
                        Math.round((product.selling_price * product.stock_quantity / Math.max(stats.totalStockValue, 1)) * 100),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            {topStockValue.length === 0 ? <p className="text-sm text-slate-600">No products available.</p> : null}
          </div>

          <div className="mt-4 flex justify-end">
            <Link
              to="/reports"
              className="inline-flex items-center gap-2 rounded-md border border-white/60 bg-white/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-900"
            >
              Detailed Reports <ArrowRight size={12} />
            </Link>
          </div>
        </PaperCard>
      </section>

      <PaperCard texture="parchment" elevation={2}>
        <div className="flex items-start gap-2">
          <Box size={16} className="mt-0.5 text-slate-700" />
          <p className="text-xs text-slate-700">
            Tip: keep reorder levels aligned with weekly demand and lead times. High reorder pressure plus low health score usually indicates procurement lag.
          </p>
        </div>
      </PaperCard>
    </div>
  )
}
