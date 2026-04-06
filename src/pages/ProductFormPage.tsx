import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { PaperCard } from '../components/skeuo/PaperCard'
import { BarcodeScanner } from '../components/barcode/BarcodeScanner'
import { useInventoryStore } from '../stores/useInventoryStore'
import { useAuthStore } from '../stores/useAuthStore'

const initialState = {
  sku: '',
  name: '',
  description: '',
  category: '',
  barcode: '',
  cost_price: 0,
  selling_price: 0,
  gst_rate: 18,
  stock_quantity: 0,
  reorder_level: 5,
  image_url: '',
}

export function ProductFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const products = useInventoryStore((state) => state.products)
  const fetchProducts = useInventoryStore((state) => state.fetchProducts)
  const createProduct = useInventoryStore((state) => state.createProduct)
  const updateProduct = useInventoryStore((state) => state.updateProduct)
  const profile = useAuthStore((state) => state.profile)

  useEffect(() => {
    if (products.length === 0) {
      fetchProducts().catch(() => undefined)
    }
  }, [fetchProducts, products.length])

  const editing = useMemo(() => products.find((item) => item.id === id), [products, id])

  const initialForm = useMemo(
    () =>
      editing
        ? {
            sku: editing.sku,
            name: editing.name,
            description: editing.description ?? '',
            category: editing.category ?? '',
            barcode: editing.barcode ?? '',
            cost_price: editing.cost_price,
            selling_price: editing.selling_price,
            gst_rate: editing.gst_rate,
            stock_quantity: editing.stock_quantity,
            reorder_level: editing.reorder_level,
            image_url: editing.image_url ?? '',
          }
        : initialState,
    [editing],
  )

  return (
    <ProductFormBody
      key={editing?.id ?? 'new'}
      initialForm={initialForm}
      editingId={editing?.id}
      products={products}
      createProduct={createProduct}
      updateProduct={updateProduct}
      profileId={profile?.id ?? null}
      navigateToInventory={() => navigate('/inventory')}
    />
  )
}

interface ProductFormBodyProps {
  initialForm: typeof initialState
  editingId?: string
  products: import('../types').Product[]
  createProduct: (payload: Omit<import('../types').Product, 'id' | 'updated_at'>) => Promise<void>
  updateProduct: (id: string, payload: Partial<import('../types').Product>) => Promise<void>
  profileId: string | null
  navigateToInventory: () => void
}

function ProductFormBody({
  initialForm,
  editingId,
  products,
  createProduct,
  updateProduct,
  profileId,
  navigateToInventory,
}: ProductFormBodyProps) {
  const [form, setForm] = useState(initialForm)
  const [scanMessage, setScanMessage] = useState<string | null>(null)
  const [lookupLoading, setLookupLoading] = useState(false)

  function applyUnknownProductFallback(code: string) {
    setForm((prev) => ({
      ...prev,
      barcode: code,
      sku: !prev.sku || prev.sku === prev.barcode ? code : prev.sku,
      name: !prev.name || prev.name.startsWith('Scanned Item ') ? `Scanned Item ${code.slice(-5)}` : prev.name,
      description:
        !prev.description || prev.description.startsWith('Auto-created from barcode ')
          ? `Auto-created from barcode ${code}. Update details if needed.`
          : prev.description,
      category: !prev.category || prev.category === 'General' ? 'General' : prev.category,
    }))
  }

  const applyBarcodeDetails = useCallback(async (rawCode: string) => {
    const code = rawCode.trim()
    if (!code) return

    const matchedProduct = products.find((item) => (item.barcode ?? '').trim() === code || item.sku.trim() === code)

    if (matchedProduct) {
      setForm((prev) => ({
        ...prev,
        barcode: code,
        sku: !prev.sku || prev.sku === prev.barcode ? matchedProduct.sku || code : prev.sku,
        name: !prev.name || prev.name.startsWith('Scanned Item ') ? matchedProduct.name : prev.name,
        description:
          !prev.description || prev.description.startsWith('Auto-created from barcode ')
            ? matchedProduct.description || ''
            : prev.description,
        category: !prev.category || prev.category === 'General' ? matchedProduct.category || '' : prev.category,
        cost_price: prev.cost_price || matchedProduct.cost_price,
        selling_price: prev.selling_price || matchedProduct.selling_price,
        gst_rate: prev.gst_rate || matchedProduct.gst_rate,
      }))

      setScanMessage(`Matched ${matchedProduct.name}. Product details were auto-filled.`)
      return
    }

    setForm((prev) => ({
      ...prev,
      barcode: code,
      sku: prev.sku || code,
    }))

    setLookupLoading(true)
    setScanMessage(`Scanned ${code}. Looking up product details...`)

    try {
      const controller = new AbortController()
      const timeoutId = window.setTimeout(() => controller.abort(), 7000)

      const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(code)}.json`, {
        signal: controller.signal,
      })
      window.clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error('Lookup request failed')
      }

      type OffResponse = {
        status?: number
        product?: {
          product_name?: string
          brands?: string
          quantity?: string
          categories_tags?: string[]
          image_front_url?: string
        }
      }

      const data = (await response.json()) as OffResponse

      if (data.status !== 1 || !data.product) {
        applyUnknownProductFallback(code)
        setScanMessage(`Barcode ${code} captured. Draft details are ready. Review and save.`)
        return
      }

      const p = data.product
      const category = p.categories_tags?.[0]?.replace('en:', '').replaceAll('-', ' ') ?? ''
      const brand = p.brands?.trim() ?? ''
      const quantity = p.quantity?.trim() ?? ''
      const composedDescription = [brand, quantity].filter(Boolean).join(' | ')

      setForm((prev) => ({
        ...prev,
        barcode: code,
        sku: !prev.sku || prev.sku === prev.barcode ? code : prev.sku,
        name: !prev.name || prev.name.startsWith('Scanned Item ') ? p.product_name || '' : prev.name,
        description:
          !prev.description || prev.description.startsWith('Auto-created from barcode ')
            ? composedDescription
            : prev.description,
        category: !prev.category || prev.category === 'General' ? category : prev.category,
        image_url: !prev.image_url ? p.image_front_url || '' : prev.image_url,
      }))

      setScanMessage(`Fetched product details for ${code}. Please review and submit.`)
    } catch {
      applyUnknownProductFallback(code)
      setScanMessage(`Barcode ${code} captured. Draft details are ready. Review and save.`)
    } finally {
      setLookupLoading(false)
    }
  }, [products])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!profileId) return

    if (editingId) {
      await updateProduct(editingId, {
        ...form,
        description: form.description || null,
        category: form.category || null,
        barcode: form.barcode || null,
        image_url: form.image_url || null,
      })
    } else {
      await createProduct({
        ...form,
        description: form.description || null,
        category: form.category || null,
        barcode: form.barcode || null,
        image_url: form.image_url || null,
        created_by: profileId,
      })
    }

    navigateToInventory()
  }

  return (
    <div className="blueprint-bg rounded-2xl p-3 sm:p-4 md:p-6">
      <PaperCard texture="graph" elevation={5} className="mx-auto max-w-4xl">
        <h2 className="font-title text-3xl text-slate-900">{editingId ? 'Edit Product' : 'Add Product'}</h2>

        <div className="mt-4 space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-700">Scan Barcode</p>
          <BarcodeScanner onScan={applyBarcodeDetails} />
          <p className="text-xs text-slate-700">Tip: Keep the product barcode horizontal and centered in the scan area.</p>
          {scanMessage ? (
            <p className="rounded-lg border border-sky-200 bg-sky-50/90 px-3 py-2 text-sm text-sky-800">{scanMessage}</p>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-2">
          {Object.entries(form).map(([key, value]) => {
            const isNumber = typeof value === 'number'

            if (key === 'barcode') {
              return (
                <label key={key} className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.2em] text-slate-700">{key.replaceAll('_', ' ')}</span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      value={value}
                      type="text"
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          barcode: e.target.value,
                        }))
                      }
                      placeholder="Paste or type barcode"
                      className="w-full rounded-lg border border-white/60 bg-white/60 px-3 py-2 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void applyBarcodeDetails(String(value ?? ''))
                      }}
                      disabled={lookupLoading}
                      className="w-full rounded-lg border border-white/70 bg-white/70 px-3 py-2 text-sm font-semibold text-slate-900 shadow-skeuo sm:w-auto"
                    >
                      {lookupLoading ? 'Looking up...' : 'Auto-fill'}
                    </button>
                  </div>
                </label>
              )
            }

            return (
              <label key={key} className="space-y-2">
                <span className="text-xs uppercase tracking-[0.2em] text-slate-700">{key.replaceAll('_', ' ')}</span>
                <input
                  value={value}
                  required={['sku', 'name'].includes(key)}
                  type={isNumber ? 'number' : 'text'}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      [key]: isNumber ? Number(e.target.value || 0) : e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-white/60 bg-white/60 px-3 py-2 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
                />
              </label>
            )
          })}

          <div className="md:col-span-2">
            <LeatherButton variant="wood" size="lg" className="w-full" type="submit">
              SUBMIT
            </LeatherButton>
          </div>
        </form>
      </PaperCard>
    </div>
  )
}
