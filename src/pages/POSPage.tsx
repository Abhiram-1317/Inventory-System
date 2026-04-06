import { useCallback, useEffect, useState } from 'react'
import { Download, Mic, QrCode, Trash2 } from 'lucide-react'
import { jsPDF } from 'jspdf'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { LCDDisplay } from '../components/skeuo/LCDDisplay'
import { ReceiptPrinter } from '../components/skeuo/ReceiptPrinter'
import { BarcodeScanner } from '../components/barcode/BarcodeScanner'
import { api } from '../lib/api'
import type { CouponValidation, Customer } from '../types'
import { useInventoryStore } from '../stores/useInventoryStore'
import { usePOSStore } from '../stores/usePOSStore'
import { useAuthStore } from '../stores/useAuthStore'
import { toCurrency } from '../lib/utils'

export function POSPage() {
  const products = useInventoryStore((state) => state.products)
  const fetchProducts = useInventoryStore((state) => state.fetchProducts)
  const cart = usePOSStore((state) => state.cart)
  const heldCarts = usePOSStore((state) => state.heldCarts)
  const customerName = usePOSStore((state) => state.customerName)
  const setCustomerName = usePOSStore((state) => state.setCustomerName)
  const discount = usePOSStore((state) => state.discount)
  const setDiscount = usePOSStore((state) => state.setDiscount)
  const addToCart = usePOSStore((state) => state.addToCart)
  const removeFromCart = usePOSStore((state) => state.removeFromCart)
  const holdCurrentCart = usePOSStore((state) => state.holdCurrentCart)
  const resumeHeldCart = usePOSStore((state) => state.resumeHeldCart)
  const removeHeldCart = usePOSStore((state) => state.removeHeldCart)
  const subtotal = usePOSStore((state) => state.subtotal)
  const taxAmount = usePOSStore((state) => state.taxAmount)
  const total = usePOSStore((state) => state.total)
  const completeSale = usePOSStore((state) => state.completeSale)
  const offlineQueueCount = usePOSStore((state) => state.offlineQueueCount)

  const profile = useAuthStore((state) => state.profile)

  const [showReceipt, setShowReceipt] = useState(false)
  const [receiptLines, setReceiptLines] = useState<string[]>([])
  const [splitCash, setSplitCash] = useState(0)
  const [splitCard, setSplitCard] = useState(0)
  const [splitUpi, setSplitUpi] = useState(0)
  const [refundInvoice, setRefundInvoice] = useState('')
  const [refundReason, setRefundReason] = useState('Customer return')
  const [refundStatus, setRefundStatus] = useState<string | null>(null)
  const [customerPhone, setCustomerPhone] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [customerLookupStatus, setCustomerLookupStatus] = useState<string | null>(null)
  const [pointsToRedeem, setPointsToRedeem] = useState(0)
  const [couponCode, setCouponCode] = useState('')
  const [couponDiscount, setCouponDiscount] = useState(0)
  const [couponStatus, setCouponStatus] = useState<string | null>(null)
  const [extraDiscount, setExtraDiscount] = useState(0)

  useEffect(() => {
    setDiscount(pointsToRedeem + couponDiscount + extraDiscount)
  }, [pointsToRedeem, couponDiscount, extraDiscount, setDiscount])

  const downloadReceiptPdf = useCallback(() => {
    if (receiptLines.length === 0) return

    const doc = new jsPDF({ unit: 'mm', format: [80, 180] })
    let y = 8

    doc.setFont('courier', 'bold')
    doc.setFontSize(11)
    doc.text('Aqua Ledger Receipt', 40, y, { align: 'center' })
    y += 5

    doc.setFont('courier', 'normal')
    doc.setFontSize(8)
    doc.text(new Date().toLocaleString(), 40, y, { align: 'center' })
    y += 5
    doc.line(4, y, 76, y)
    y += 4

    for (const line of receiptLines) {
      const wrapped = doc.splitTextToSize(line, 70)
      for (const segment of wrapped) {
        doc.text(segment, 5, y)
        y += 4
      }
    }

    y += 1
    doc.line(4, y, 76, y)
    y += 4
    doc.text('Thank you for shopping', 40, y, { align: 'center' })

    const invoice = receiptLines[0]?.replace('Invoice ', '').trim() || `receipt-${Date.now()}`
    doc.save(`receipt-${invoice}.pdf`)
  }, [receiptLines])

  const scanHandler = useCallback((barcode: string) => {
    const normalized = barcode.trim()
    const product = products.find((item) => {
      const itemBarcode = item.barcode?.trim() ?? ''
      const itemSku = item.sku.trim()
      return itemBarcode === normalized || itemSku === normalized
    })

    if (product) {
      addToCart(product)
    }
  }, [addToCart, products])

  const derived = {
    subtotal: subtotal(),
    tax: taxAmount(),
    total: total(),
  }

  async function finalize(method: 'cash' | 'card' | 'upi' | 'split') {
    if (!profile) return

    let paymentBreakup: { cash: number; card: number; upi: number } | undefined
    if (method === 'split') {
      const sum = Number((splitCash + splitCard + splitUpi).toFixed(2))
      const expected = Number(derived.total.toFixed(2))
      if (sum !== expected) {
        setRefundStatus(`Split payment must equal total ${toCurrency(derived.total)}.`)
        return
      }
      paymentBreakup = { cash: splitCash, card: splitCard, upi: splitUpi }
    }

    const result = await completeSale(method, profile.id, {
      paymentBreakup,
      customerId: selectedCustomer?.id,
      customerPhone: customerPhone.trim() || undefined,
      pointsRedeemed: pointsToRedeem,
      couponCode: couponCode.trim() || undefined,
    })
    if (!result.success) return

    const lines = [
      `Invoice ${result.id}`,
      ...cart.map((item) => `${item.product.name} x${item.quantity} ${toCurrency(item.product.selling_price * item.quantity)}`),
      `Subtotal ${toCurrency(derived.subtotal)}`,
      `Tax ${toCurrency(derived.tax)}`,
      `Discount ${toCurrency(discount)}`,
      `Total ${toCurrency(derived.total)}`,
    ]
    setReceiptLines(lines)
    setShowReceipt(true)
    setSplitCash(0)
    setSplitCard(0)
    setSplitUpi(0)
    setPointsToRedeem(0)
    setCouponCode('')
    setCouponDiscount(0)
    setCouponStatus(null)
    setExtraDiscount(0)
    setCustomerLookupStatus(null)
    setRefundStatus(null)
    fetchProducts().catch(() => undefined)
  }

  async function applyCouponCode() {
    const code = couponCode.trim().toUpperCase()
    if (!code) {
      setCouponDiscount(0)
      setCouponStatus('Enter a coupon code.')
      return
    }

    setCouponStatus('Validating coupon...')
    try {
      const result = await api.post<CouponValidation>('/coupons/validate', {
        code,
        subtotal: derived.subtotal,
      })
      setCouponCode(code)
      setCouponDiscount(result.discount_amount)
      setCouponStatus(`Coupon applied: ${toCurrency(result.discount_amount)} discount`)
    } catch (error) {
      setCouponDiscount(0)
      setCouponStatus((error as Error).message)
    }
  }

  async function lookupCustomerByPhone() {
    const phone = customerPhone.trim()
    if (!phone) {
      setSelectedCustomer(null)
      setCustomerLookupStatus('Enter a phone number to lookup customer.')
      return
    }

    setCustomerLookupStatus('Looking up customer...')
    try {
      const rows = await api.get<Customer[]>(`/customers?phone=${encodeURIComponent(phone)}`)
      const exact = rows.find((row) => row.phone.trim() === phone)
      if (exact) {
        setSelectedCustomer(exact)
        setPointsToRedeem(0)
        if (!customerName && exact.name) {
          setCustomerName(exact.name)
        }
        setCustomerLookupStatus(`Customer found. Loyalty points: ${exact.loyalty_points}`)
        return
      }

      const created = await api.post<Customer>('/customers', {
        phone,
        name: customerName.trim() || null,
      })
      setSelectedCustomer(created)
      setPointsToRedeem(0)
      setCustomerLookupStatus('New customer profile created for this phone.')
    } catch (error) {
      setSelectedCustomer(null)
      setCustomerLookupStatus((error as Error).message)
    }
  }

  async function processRefund() {
    const invoice = refundInvoice.trim()
    if (!invoice) return

    setRefundStatus('Processing refund...')
    try {
      const sale = await api.get<{ id: string; items: Array<{ id: string; quantity: number }> }>(`/sales/by-invoice/${invoice}`)
      const refund = await api.post<{ total_refund: number }>(`/sales/${sale.id}/refund`, {
        reason: refundReason,
        items: sale.items.map((item) => ({ sale_item_id: item.id, quantity: item.quantity })),
      })

      setRefundStatus(`Refund completed: ${toCurrency(refund.total_refund)}`)
      fetchProducts().catch(() => undefined)
    } catch (error) {
      setRefundStatus((error as Error).message)
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
      <section className="rounded-xl border border-white/55 bg-receipt p-3 shadow-paper-4 sm:p-4">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-title text-2xl text-slate-900">Checkout</h3>
          <span className="rounded-md border border-white/60 bg-white/50 px-2 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-700">
            Live Cart
          </span>
        </div>

        <div className="space-y-2 border-y border-dashed border-slate-300 py-3 font-receipt text-sm text-slate-800">
          {cart.length === 0 ? <p>No items in cart yet.</p> : null}
          {cart.map((item) => (
            <div key={item.product.id} className="flex items-start justify-between gap-3">
              <span>{item.product.name} x{item.quantity}</span>
              <button onClick={() => removeFromCart(item.product.id)} className="text-rose-700">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.2em] text-zinc-600">Customer</span>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-md border border-white/60 bg-white/55 px-2 py-1 text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.2em] text-zinc-600">Phone</span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full rounded-md border border-white/60 bg-white/55 px-2 py-1 text-slate-900"
                placeholder="Customer phone"
              />
              <LeatherButton size="sm" variant="chrome" className="w-full sm:w-auto" onClick={lookupCustomerByPhone}>Lookup</LeatherButton>
            </div>
          </label>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.2em] text-zinc-600">Discount</span>
            <input
              value={extraDiscount}
              onChange={(e) => setExtraDiscount(Number(e.target.value || 0))}
              type="number"
              className="w-full rounded-md border border-white/60 bg-white/55 px-2 py-1 text-slate-900"
            />
          </label>
        </div>

        <div className="mt-2 rounded-md border border-sky-200 bg-sky-50 px-2 py-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-sky-800">Coupon</p>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="Enter coupon code"
              className="w-full rounded-md border border-sky-200 bg-white/85 px-2 py-1 text-sm text-slate-900"
            />
            <LeatherButton variant="chrome" size="sm" className="w-full sm:w-auto" onClick={applyCouponCode}>Apply</LeatherButton>
          </div>
          {couponStatus ? <p className="mt-1 text-xs text-slate-700">{couponStatus}</p> : null}
        </div>

        {selectedCustomer ? (
          <div className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
            Linked customer: {selectedCustomer.name || 'Guest'} ({selectedCustomer.phone}) | Points: {selectedCustomer.loyalty_points}
          </div>
        ) : null}
        {selectedCustomer ? (
          <div className="mt-2 grid gap-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-2 sm:grid-cols-[1fr_auto]">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.2em] text-amber-800">Redeem Loyalty Points</p>
              <input
                type="number"
                min={0}
                max={selectedCustomer.loyalty_points}
                value={pointsToRedeem}
                onChange={(e) => setPointsToRedeem(Math.max(0, Math.min(selectedCustomer.loyalty_points, Number(e.target.value || 0))))}
                className="w-full rounded-md border border-amber-200 bg-white/80 px-2 py-1 text-sm text-slate-900"
              />
            </div>
            <LeatherButton
              variant="gold"
              size="sm"
              onClick={() => setPointsToRedeem(Math.max(0, pointsToRedeem))}
              disabled={pointsToRedeem <= 0}
            >
              Apply as Discount
            </LeatherButton>
          </div>
        ) : null}
        {customerLookupStatus ? (
          <p className="mt-2 text-xs text-slate-700">{customerLookupStatus}</p>
        ) : null}

        <div className="mt-4 space-y-2">
          <LCDDisplay value={`SUB ${toCurrency(derived.subtotal)}`} color="green" />
          <LCDDisplay value={`GST ${toCurrency(derived.tax)}`} color="amber" />
          <LCDDisplay value={`TOT ${toCurrency(derived.total)}`} color="green" className="text-4xl" />
        </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          <LeatherButton variant="wood" onClick={() => finalize('cash')}>Cash</LeatherButton>
          <LeatherButton variant="chrome" onClick={() => finalize('card')}>Card</LeatherButton>
          <LeatherButton variant="gold" onClick={() => finalize('upi')}>UPI</LeatherButton>
        </div>

        <div className="mt-3 rounded-lg border border-white/60 bg-white/55 p-3">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-700">Split Payment</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <input type="number" value={splitCash} onChange={(e) => setSplitCash(Number(e.target.value || 0))} placeholder="Cash" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
            <input type="number" value={splitCard} onChange={(e) => setSplitCard(Number(e.target.value || 0))} placeholder="Card" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
            <input type="number" value={splitUpi} onChange={(e) => setSplitUpi(Number(e.target.value || 0))} placeholder="UPI" className="rounded-md border border-white/70 bg-white/80 px-2 py-1" />
          </div>
          <div className="mt-2 flex flex-col gap-2 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between">
            <span>Entered: {toCurrency(splitCash + splitCard + splitUpi)}</span>
            <LeatherButton variant="chrome" size="sm" className="w-full sm:w-auto" onClick={() => finalize('split')}>Pay Split</LeatherButton>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-white/55 bg-white/28 p-3 text-xs uppercase tracking-[0.2em] text-slate-800 backdrop-blur-md">
          Pending Offline Sales: {offlineQueueCount}
        </div>

        <ReceiptPrinter visible={showReceipt} lines={receiptLines} />

        {showReceipt ? (
          <div className="mt-3">
            <LeatherButton variant="chrome" className="inline-flex w-full items-center justify-center gap-2 sm:w-auto" onClick={downloadReceiptPdf}>
              <Download size={16} /> Download Receipt PDF
            </LeatherButton>
          </div>
        ) : null}

        <div className="mt-3 rounded-lg border border-white/60 bg-white/55 p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <input
              value={refundInvoice}
              onChange={(e) => setRefundInvoice(e.target.value)}
              placeholder="Invoice number for refund"
              className="w-full rounded-md border border-white/70 bg-white/80 px-2 py-1 sm:flex-1"
            />
            <input
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Reason"
              className="w-full rounded-md border border-white/70 bg-white/80 px-2 py-1 sm:flex-1"
            />
            <LeatherButton variant="wood" size="sm" className="w-full sm:w-auto" onClick={processRefund}>Refund</LeatherButton>
          </div>
          {refundStatus ? <p className="mt-2 text-xs text-slate-700">{refundStatus}</p> : null}
        </div>
      </section>

      <section className="space-y-4">
        <BarcodeScanner onScan={scanHandler} />

        <div className="rounded-xl border border-white/55 bg-white/26 p-3 text-slate-900 shadow-skeuo backdrop-blur-md">
          <h3 className="mb-3 flex items-center gap-2 font-title text-xl">
            <QrCode size={18} /> Product Quick Add
          </h3>
          <div className="grid max-h-[360px] gap-2 overflow-y-auto sm:grid-cols-2">
            {products.map((product) => (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                className="rounded-lg border border-white/60 bg-white/50 p-3 text-left shadow-skeuo transition hover:translate-y-[-1px]"
              >
                <div className="text-sm font-semibold">{product.name}</div>
                <div className="mt-1 font-lcd text-lg text-sky-800">{toCurrency(product.selling_price)}</div>
              </button>
            ))}
          </div>
        </div>

        <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/60 bg-white/42 px-4 py-3 text-slate-900 shadow-skeuo backdrop-blur-md">
          <Mic size={16} /> Voice Assist (Preview)
        </button>

        <div className="rounded-xl border border-white/55 bg-white/26 p-3 text-slate-900 shadow-skeuo backdrop-blur-md">
          <h3 className="mb-2 font-title text-lg">Held Carts</h3>
          <div className="mb-2">
            <LeatherButton size="sm" variant="chrome" onClick={() => holdCurrentCart()} disabled={cart.length === 0}>
              Hold Current Cart
            </LeatherButton>
          </div>
          <div className="space-y-2">
            {heldCarts.length === 0 ? <p className="text-sm text-slate-600">No held carts.</p> : null}
            {heldCarts.map((held) => (
              <div key={held.id} className="flex flex-col gap-2 rounded-md border border-white/60 bg-white/60 px-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold">{held.name}</p>
                  <p className="text-xs text-slate-600">{held.cart.length} items</p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <LeatherButton size="sm" variant="gold" className="w-full" onClick={() => resumeHeldCart(held.id)}>Resume</LeatherButton>
                  <LeatherButton size="sm" variant="wood" className="w-full" onClick={() => removeHeldCart(held.id)}>Remove</LeatherButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
