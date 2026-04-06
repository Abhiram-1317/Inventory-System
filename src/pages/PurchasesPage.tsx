import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, PackageCheck, Plus } from 'lucide-react'
import { jsPDF } from 'jspdf'
import { PaperCard } from '../components/skeuo/PaperCard'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { api } from '../lib/api'
import { toCurrency } from '../lib/utils'
import type { PurchaseOrder, ReorderSuggestion, Supplier } from '../types'

export function PurchasesPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [reorderSuggestions, setReorderSuggestions] = useState<ReorderSuggestion[]>([])
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([])
  const [supplierName, setSupplierName] = useState('')
  const [selectedSupplierId, setSelectedSupplierId] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const reorderTotal = useMemo(
    () => reorderSuggestions.reduce((sum, item) => sum + item.estimated_cost, 0),
    [reorderSuggestions],
  )

  const refresh = useCallback(async () => {
    const [supplierRows, suggestionsRows, purchaseRows] = await Promise.all([
      api.get<Supplier[]>('/suppliers'),
      api.get<ReorderSuggestion[]>('/reorders/suggestions'),
      api.get<PurchaseOrder[]>('/purchases'),
    ])

    setSuppliers(supplierRows)
    setReorderSuggestions(suggestionsRows)
    setPurchaseOrders(purchaseRows)

    if (!selectedSupplierId && supplierRows.length > 0) {
      setSelectedSupplierId(supplierRows[0].id)
    }
  }, [selectedSupplierId])

  useEffect(() => {
    refresh().catch(() => setMessage('Failed to load purchase data.'))
  }, [refresh])

  async function createSupplier() {
    if (!supplierName.trim()) return
    setLoading(true)
    setMessage(null)
    try {
      await api.post('/suppliers', { name: supplierName.trim() })
      setSupplierName('')
      await refresh()
      setMessage('Supplier created.')
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function createPurchaseFromSuggestions() {
    if (!selectedSupplierId || reorderSuggestions.length === 0) return

    setLoading(true)
    setMessage(null)
    try {
      await api.post('/purchases', {
        supplier_id: selectedSupplierId,
        items: reorderSuggestions.map((item) => ({
          product_id: item.product_id,
          quantity_ordered: item.suggested_qty,
          unit_cost: item.estimated_unit_cost,
        })),
      })
      await refresh()
      setMessage('Purchase order created from reorder suggestions.')
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  async function receivePurchase(po: PurchaseOrder) {
    const batchCode = window.prompt('Optional batch code for this GRN (leave blank to skip):', '') ?? ''
    const expiryDate = window.prompt('Optional expiry date (YYYY-MM-DD) for this GRN:', '') ?? ''
    const manufacturingDate = window.prompt('Optional manufacturing date (YYYY-MM-DD):', '') ?? ''

    setLoading(true)
    setMessage(null)
    try {
      await api.post(`/purchases/${po.id}/receive`, {
        items: po.items.map((item) => {
          const remaining = Math.max(item.quantity_ordered - item.quantity_received, 0)
          return {
            purchase_item_id: item.id,
            quantity_received: remaining,
            batch_code: batchCode || null,
            expiry_date: expiryDate || null,
            manufacturing_date: manufacturingDate || null,
          }
        }),
      })
      await refresh()
      setMessage('GRN completed with batch tracking and stock updated.')
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  function downloadPoPdf(po: PurchaseOrder) {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    let y = 12

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.text('Purchase Order', 14, y)
    y += 8

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.text(`PO: ${po.po_number}`, 14, y)
    y += 6
    doc.text(`Supplier: ${po.supplier_name}`, 14, y)
    y += 6
    doc.text(`Status: ${po.status.toUpperCase()}`, 14, y)
    y += 8

    doc.setFont('helvetica', 'bold')
    doc.text('Product', 14, y)
    doc.text('Qty', 120, y)
    doc.text('Unit Cost', 145, y)
    doc.text('Total', 178, y, { align: 'right' })
    y += 3
    doc.line(14, y, 196, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    for (const item of po.items) {
      doc.text(item.product_name.slice(0, 56), 14, y)
      doc.text(String(item.quantity_ordered), 120, y)
      doc.text(toCurrency(item.unit_cost), 145, y)
      doc.text(toCurrency(item.line_total), 178, y, { align: 'right' })
      y += 6
    }

    y += 2
    doc.line(14, y, 196, y)
    y += 8
    doc.setFont('helvetica', 'bold')
    doc.text(`Expected Total: ${toCurrency(po.expected_total)}`, 178, y, { align: 'right' })

    doc.save(`${po.po_number}.pdf`)
  }

  return (
    <div className="space-y-4">
      <PaperCard texture="parchment" elevation={4}>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-title text-2xl text-slate-900">Smart Reorder Automation</h2>
          <span className="rounded-full border border-white/70 bg-white/70 px-3 py-1 text-xs font-semibold text-slate-800">
            Estimated: {toCurrency(reorderTotal)}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_auto_auto]">
          <select
            value={selectedSupplierId}
            onChange={(event) => setSelectedSupplierId(event.target.value)}
            className="w-full rounded-lg border border-white/70 bg-white/70 px-3 py-2 text-sm text-slate-900"
          >
            <option value="">Select supplier</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
            ))}
          </select>

          <LeatherButton
            variant="gold"
            onClick={createPurchaseFromSuggestions}
            disabled={!selectedSupplierId || reorderSuggestions.length === 0 || loading}
            className="inline-flex w-full items-center justify-center gap-2 xl:w-auto"
          >
            <Plus size={14} /> Create PO from Suggestions
          </LeatherButton>

          <LeatherButton
            variant="chrome"
            onClick={() => refresh().catch(() => setMessage('Failed to refresh.'))}
            disabled={loading}
            className="w-full xl:w-auto"
          >
            Refresh
          </LeatherButton>
        </div>

        <div className="mt-4 hidden overflow-auto md:block">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-slate-700">
                <th className="p-2">Product</th>
                <th className="p-2">SKU</th>
                <th className="p-2">Stock</th>
                <th className="p-2">Reorder</th>
                <th className="p-2">Suggest Qty</th>
                <th className="p-2">Estimated</th>
              </tr>
            </thead>
            <tbody>
              {reorderSuggestions.map((item) => (
                <tr key={item.product_id} className="border-b border-dashed border-slate-300/70 text-slate-800">
                  <td className="p-2">{item.name}</td>
                  <td className="p-2">{item.sku}</td>
                  <td className="p-2 font-lcd">{item.stock_quantity}</td>
                  <td className="p-2 font-lcd">{item.reorder_level}</td>
                  <td className="p-2 font-lcd">{item.suggested_qty}</td>
                  <td className="p-2 font-lcd">{toCurrency(item.estimated_cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 space-y-2 md:hidden">
          {reorderSuggestions.map((item) => (
            <div key={item.product_id} className="rounded-lg border border-white/70 bg-white/70 p-3 text-sm text-slate-800">
              <p className="font-semibold text-slate-900">{item.name}</p>
              <p className="text-xs text-slate-600">SKU: {item.sku}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 font-lcd text-xs">
                <span>Stock: {item.stock_quantity}</span>
                <span>Reorder: {item.reorder_level}</span>
                <span>Suggest: {item.suggested_qty}</span>
                <span>{toCurrency(item.estimated_cost)}</span>
              </div>
            </div>
          ))}
        </div>
      </PaperCard>

      <PaperCard texture="lined" elevation={4}>
        <h3 className="font-title text-xl text-slate-900">Supplier Management</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
          <input
            value={supplierName}
            onChange={(event) => setSupplierName(event.target.value)}
            placeholder="Add supplier name"
            className="rounded-lg border border-white/70 bg-white/70 px-3 py-2 text-sm text-slate-900"
          />
          <LeatherButton variant="wood" className="w-full sm:w-auto" onClick={createSupplier} disabled={loading || supplierName.trim().length === 0}>
            Add Supplier
          </LeatherButton>
        </div>
      </PaperCard>

      <PaperCard texture="graph" elevation={4}>
        <h3 className="font-title text-xl text-slate-900">Purchase Orders & GRN</h3>
        <div className="mt-4 space-y-3">
          {purchaseOrders.map((po) => (
            <div key={po.id} className="rounded-lg border border-white/70 bg-white/65 p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{po.po_number}</p>
                  <p className="text-xs text-slate-700">{po.supplier_name} • {po.status.toUpperCase()}</p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center">
                  <LeatherButton variant="chrome" className="inline-flex w-full items-center justify-center gap-2 sm:w-auto" onClick={() => downloadPoPdf(po)}>
                    <Download size={14} /> PO PDF
                  </LeatherButton>
                  <LeatherButton
                    variant="gold"
                    className="inline-flex w-full items-center justify-center gap-2 sm:w-auto"
                    onClick={() => receivePurchase(po)}
                    disabled={loading || po.status === 'received'}
                  >
                    <PackageCheck size={14} /> Receive Stock
                  </LeatherButton>
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-800">Expected Total: {toCurrency(po.expected_total)}</p>
            </div>
          ))}
        </div>
      </PaperCard>

      {message ? (
        <div className="rounded-lg border border-sky-200 bg-sky-50/90 px-3 py-2 text-sm text-sky-800">{message}</div>
      ) : null}
    </div>
  )
}
