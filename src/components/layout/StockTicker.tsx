import { useMemo } from 'react'
import { AlertTriangle, PackageCheck } from 'lucide-react'
import { useInventoryStore } from '../../stores/useInventoryStore'

export function StockTicker() {
  const products = useInventoryStore((state) => state.products)

  const lowStock = useMemo(
    () => products.filter((item) => item.stock_quantity <= item.reorder_level).slice(0, 8),
    [products],
  )

  return (
    <div className="relative overflow-hidden border-t border-white/45 bg-white/20 py-1.5 backdrop-blur-md sm:py-2">
      <div className="animate-marquee whitespace-nowrap text-[11px] uppercase tracking-[0.14em] text-slate-900 sm:text-xs sm:tracking-[0.2em]">
        {lowStock.length === 0 ? (
          <span className="mx-8 inline-flex items-center gap-2">
            <PackageCheck size={14} /> Inventory stable. All stock above reorder thresholds.
          </span>
        ) : (
          lowStock.map((item) => (
            <span key={item.id} className="mx-8 inline-flex items-center gap-2 text-rose-700">
              <AlertTriangle size={14} /> {item.name}: {item.stock_quantity} units left
            </span>
          ))
        )}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#9cc4d8] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#9cc4d8] to-transparent" />
    </div>
  )
}
