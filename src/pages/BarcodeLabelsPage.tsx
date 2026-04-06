import { useEffect, useMemo, useRef, useState } from 'react'
import JsBarcode from 'jsbarcode'
import { Printer, Search } from 'lucide-react'
import { PaperCard } from '../components/skeuo/PaperCard'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { useInventoryStore } from '../stores/useInventoryStore'
import type { Product } from '../types'

type LabelFormat = '58mm' | '80mm'

type SelectedMap = Record<string, number>

function barcodeValueForProduct(product: Product): string {
  return (product.barcode?.trim() || product.sku.trim() || product.id).slice(0, 32)
}

function LabelSvg({ product }: { product: Product }) {
  const svgRef = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    if (!svgRef.current) return
    JsBarcode(svgRef.current, barcodeValueForProduct(product), {
      format: 'CODE128',
      width: 1.7,
      height: 42,
      margin: 0,
      displayValue: true,
      fontSize: 11,
      lineColor: '#111827',
      background: '#ffffff',
    })
  }, [product])

  return <svg ref={svgRef} />
}

export function BarcodeLabelsPage() {
  const products = useInventoryStore((state) => state.products)
  const fetchProducts = useInventoryStore((state) => state.fetchProducts)
  const [query, setQuery] = useState('')
  const [format, setFormat] = useState<LabelFormat>('58mm')
  const [selected, setSelected] = useState<SelectedMap>({})

  useEffect(() => {
    if (products.length === 0) {
      fetchProducts().catch(() => undefined)
    }
  }, [fetchProducts, products.length])

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return products
    return products.filter((product) => {
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        (product.barcode ?? '').toLowerCase().includes(q)
      )
    })
  }, [products, query])

  const selectedProducts = useMemo(() => {
    return products
      .filter((product) => (selected[product.id] ?? 0) > 0)
      .flatMap((product) => Array.from({ length: selected[product.id] ?? 0 }, () => product))
  }, [products, selected])

  function toggleProduct(productId: string, checked: boolean) {
    setSelected((prev) => {
      if (!checked) {
        const next = { ...prev }
        delete next[productId]
        return next
      }
      return { ...prev, [productId]: prev[productId] ?? 1 }
    })
  }

  function setCopies(productId: string, copies: number) {
    const safeCopies = Math.max(0, Math.min(100, copies))
    setSelected((prev) => {
      if (safeCopies === 0) {
        const next = { ...prev }
        delete next[productId]
        return next
      }
      return { ...prev, [productId]: safeCopies }
    })
  }

  function printLabels() {
    window.print()
  }

  return (
    <div className="space-y-4">
      <PaperCard texture="graph" elevation={4} className="no-print">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-title text-2xl text-slate-900">Barcode Label Generator</h2>
          <LeatherButton
            variant="gold"
            className="inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            onClick={printLabels}
            disabled={selectedProducts.length === 0}
          >
            <Printer size={14} /> Print Labels ({selectedProducts.length})
          </LeatherButton>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products by name, SKU, barcode"
              className="w-full rounded-lg border border-white/70 bg-white/70 px-9 py-2 text-sm text-slate-900"
            />
          </label>

          <select
            value={format}
            onChange={(event) => setFormat(event.target.value as LabelFormat)}
            className="w-full rounded-lg border border-white/70 bg-white/70 px-3 py-2 text-sm text-slate-900 sm:w-auto"
          >
            <option value="58mm">Thermal 58mm</option>
            <option value="80mm">Thermal 80mm</option>
          </select>
        </div>

        <div className="mt-4 hidden max-h-[420px] overflow-auto md:block">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-slate-700">
                <th className="p-2">Print</th>
                <th className="p-2">Product</th>
                <th className="p-2">SKU</th>
                <th className="p-2">Barcode</th>
                <th className="p-2">Copies</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => {
                const checked = (selected[product.id] ?? 0) > 0
                return (
                  <tr key={product.id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                    <td className="p-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => toggleProduct(product.id, event.target.checked)}
                      />
                    </td>
                    <td className="p-2">{product.name}</td>
                    <td className="p-2">{product.sku}</td>
                    <td className="p-2 font-lcd">{product.barcode || 'N/A'}</td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={selected[product.id] ?? 0}
                        onChange={(event) => setCopies(product.id, Number(event.target.value || 0))}
                        className="w-20 rounded-md border border-white/70 bg-white/70 px-2 py-1"
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 space-y-2 md:hidden">
          {filteredProducts.map((product) => {
            const copies = selected[product.id] ?? 0
            const checked = copies > 0
            return (
              <div key={product.id} className="rounded-lg border border-white/70 bg-white/65 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
                    <p className="text-xs text-slate-700">SKU: {product.sku}</p>
                    <p className="font-lcd text-xs text-slate-600">Barcode: {product.barcode || 'N/A'}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => toggleProduct(product.id, event.target.checked)}
                    className="mt-1"
                  />
                </div>

                <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-2">
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-600">Copies</p>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={copies}
                    onChange={(event) => setCopies(product.id, Number(event.target.value || 0))}
                    className="w-20 rounded-md border border-white/70 bg-white/70 px-2 py-1 text-right"
                  />
                </div>
              </div>
            )
          })}
        </div>
      </PaperCard>

      <section className="print-label-root overflow-x-auto rounded-xl border border-white/50 bg-white/25 p-2 sm:p-3">
        <div className={`label-sheet ${format === '58mm' ? 'label-sheet-58' : 'label-sheet-80'}`}>
          {selectedProducts.map((product, index) => (
            <article key={`${product.id}-${index}`} className="label-card">
              <p className="label-title">{product.name}</p>
              <p className="label-sku">SKU: {product.sku}</p>
              <LabelSvg product={product} />
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
