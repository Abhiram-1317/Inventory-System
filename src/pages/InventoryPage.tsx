import { Search } from 'lucide-react'
import { useEffect } from 'react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { PaperCard } from '../components/skeuo/PaperCard'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { RealisticSwitch } from '../components/skeuo/RealisticSwitch'
import { useInventoryStore } from '../stores/useInventoryStore'
import { toCurrency } from '../lib/utils'

export function InventoryPage() {
  const allProducts = useInventoryStore((state) => state.products)
  const loading = useInventoryStore((state) => state.loading)
  const error = useInventoryStore((state) => state.error)
  const fetchProducts = useInventoryStore((state) => state.fetchProducts)
  const filters = useInventoryStore((state) => state.filters)
  const setFilters = useInventoryStore((state) => state.setFilters)
  const remove = useInventoryStore((state) => state.deleteProduct)

  const categories = [...new Set(allProducts.map((product) => product.category).filter(Boolean))] as string[]

  const products = useMemo(() => {
    return allProducts.filter((product) => {
      const query = filters.query.trim().toLowerCase()
      const queryMatch =
        query.length === 0 ||
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        (product.barcode ?? '').toLowerCase().includes(query)

      const categoryMatch = filters.category.length === 0 || product.category === filters.category
      const stockMatch = !filters.lowStockOnly || product.stock_quantity <= product.reorder_level

      return queryMatch && categoryMatch && stockMatch
    })
  }, [allProducts, filters])

  useEffect(() => {
    fetchProducts().catch(() => undefined)
  }, [fetchProducts])

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-white/55 bg-white/28 p-3 shadow-skeuo backdrop-blur-md sm:p-4 lg:grid-cols-[1fr_auto_auto]">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            value={filters.query}
            onChange={(e) => setFilters({ query: e.target.value })}
            placeholder="Search by name, SKU, or barcode"
            className="w-full rounded-lg border border-white/60 bg-white/55 px-9 py-2 text-sm text-slate-900 outline-none"
          />
        </label>

        <select
          value={filters.category}
          onChange={(e) => setFilters({ category: e.target.value })}
          className="w-full rounded-lg border border-white/60 bg-white/55 px-3 py-2 text-sm text-slate-900 lg:w-auto"
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <RealisticSwitch
          checked={filters.lowStockOnly}
          onChange={(checked) => setFilters({ lowStockOnly: checked })}
          label="Low stock only"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <PaperCard texture="parchment" elevation={3} className="sm:col-span-2 xl:col-span-3">
            <p className="text-sm text-slate-600">Loading inventory...</p>
          </PaperCard>
        ) : null}

        {!loading && error ? (
          <PaperCard texture="parchment" elevation={3} className="sm:col-span-2 xl:col-span-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <p className="text-sm text-red-600">{error}</p>
              <LeatherButton size="sm" onClick={() => fetchProducts()}>
                Retry
              </LeatherButton>
            </div>
          </PaperCard>
        ) : null}

        {!loading && !error && products.length === 0 ? (
          <PaperCard texture="parchment" elevation={3} className="sm:col-span-2 xl:col-span-3">
            <p className="text-sm text-slate-600">No products found. Try adjusting filters or add a new product.</p>
          </PaperCard>
        ) : null}

        {products.map((product) => (
          <PaperCard key={product.id} texture="parchment" elevation={4} className="polaroid-card">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-title text-xl text-slate-900">{product.name}</p>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-600">{product.sku}</p>
              </div>
              <span className="rounded-full border border-white/60 bg-white/55 px-3 py-1 text-xs font-bold text-slate-900 shadow-skeuo">
                {toCurrency(product.selling_price)}
              </span>
            </div>

            <div className="mt-3 text-sm text-slate-700">{product.description || 'No description set.'}</div>
            <div className="mt-3 flex flex-col gap-2 border-t border-dashed border-slate-300/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-lcd text-lg text-sky-800">Stock {product.stock_quantity}</span>
                {product.stock_quantity <= product.reorder_level ? (
                  <span className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-rose-700">
                    Low
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Link
                  to={`/products/${product.id}`}
                  className="rounded-md border border-white/70 bg-white/60 px-3 py-1 text-center text-xs font-semibold text-slate-900"
                >
                  Edit
                </Link>
                <button
                  onClick={() => remove(product.id)}
                  className="cursor-pointer rounded-md border border-rose-300 bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </PaperCard>
        ))}
      </div>

      <div className="flex justify-stretch sm:justify-end">
        <Link to="/products/new" className="w-full sm:w-auto">
          <LeatherButton variant="gold" className="w-full sm:w-auto">Add Product</LeatherButton>
        </Link>
      </div>
    </div>
  )
}
