import { create } from 'zustand'
import { clearOfflineSale, getOfflineSales, queueOfflineSale } from '../lib/db'
import { invoiceNumber } from '../lib/utils'
import { api } from '../lib/api'
import type { CartItem, PaymentMethod, Product } from '../types'

interface HeldCart {
  id: string
  name: string
  cart: CartItem[]
  customerName: string
  discount: number
  createdAt: string
}

interface POSState {
  cart: CartItem[]
  heldCarts: HeldCart[]
  customerName: string
  discount: number
  taxRate: number
  isProcessing: boolean
  offlineQueueCount: number
  setCustomerName: (value: string) => void
  setDiscount: (value: number) => void
  addToCart: (product: Product) => void
  removeFromCart: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  subtotal: () => number
  taxAmount: () => number
  total: () => number
  clearCart: () => void
  holdCurrentCart: (name?: string) => void
  resumeHeldCart: (id: string) => void
  removeHeldCart: (id: string) => void
  completeSale: (
    paymentMethod: PaymentMethod,
    userId: string,
    options?: {
      paymentBreakup?: { cash: number; card: number; upi: number }
      customerId?: string
      customerPhone?: string
      pointsRedeemed?: number
      couponCode?: string
    },
  ) => Promise<{ success: boolean; id: string }>
  hydrateOfflineQueue: () => Promise<void>
  syncOfflineQueue: (userId: string) => Promise<void>
}

export const usePOSStore = create<POSState>((set, get) => ({
  cart: [],
  heldCarts: [],
  customerName: '',
  discount: 0,
  taxRate: 18,
  isProcessing: false,
  offlineQueueCount: 0,
  setCustomerName(value) {
    set({ customerName: value })
  },
  setDiscount(value) {
    set({ discount: value })
  },
  addToCart(product) {
    const existing = get().cart.find((item) => item.product.id === product.id)
    if (existing) {
      get().updateQuantity(product.id, existing.quantity + 1)
      return
    }
    set({ cart: [...get().cart, { product, quantity: 1 }] })
  },
  removeFromCart(productId) {
    set({ cart: get().cart.filter((item) => item.product.id !== productId) })
  },
  updateQuantity(productId, quantity) {
    const nextQuantity = Math.max(1, quantity)
    set({
      cart: get().cart.map((item) =>
        item.product.id === productId ? { ...item, quantity: nextQuantity } : item,
      ),
    })
  },
  subtotal() {
    return get().cart.reduce((sum, item) => sum + item.product.selling_price * item.quantity, 0)
  },
  taxAmount() {
    const taxable = get().subtotal() - get().discount
    return Math.max(0, taxable * (get().taxRate / 100))
  },
  total() {
    return Math.max(0, get().subtotal() - get().discount + get().taxAmount())
  },
  clearCart() {
    set({ cart: [], customerName: '', discount: 0 })
  },
  holdCurrentCart(name) {
    const state = get()
    if (state.cart.length === 0) return

    const holdName = (name || '').trim() || `Hold ${state.heldCarts.length + 1}`
    const held: HeldCart = {
      id: crypto.randomUUID(),
      name: holdName,
      cart: state.cart,
      customerName: state.customerName,
      discount: state.discount,
      createdAt: new Date().toISOString(),
    }

    set({
      heldCarts: [held, ...state.heldCarts],
      cart: [],
      customerName: '',
      discount: 0,
    })
  },
  resumeHeldCart(id) {
    const state = get()
    const held = state.heldCarts.find((row) => row.id === id)
    if (!held) return

    set({
      cart: held.cart,
      customerName: held.customerName,
      discount: held.discount,
      heldCarts: state.heldCarts.filter((row) => row.id !== id),
    })
  },
  removeHeldCart(id) {
    set({ heldCarts: get().heldCarts.filter((row) => row.id !== id) })
  },
  async hydrateOfflineQueue() {
    const queue = await getOfflineSales()
    set({ offlineQueueCount: queue.length })
  },
  async syncOfflineQueue(userId) {
    const queue = await getOfflineSales()
    for (const item of queue) {
      const payload = item.payload as {
        sale: Record<string, unknown>
        items: Array<Record<string, unknown>>
      }

      try {
        await api.post('/sales', {
          ...payload.sale,
          user_id: userId,
          items: payload.items,
        })
        await clearOfflineSale(item.id)
      } catch {
        continue
      }
    }

    const pending = await getOfflineSales()
    set({ offlineQueueCount: pending.length })
  },
  async completeSale(paymentMethod, userId, options) {
    const state = get()
    if (state.cart.length === 0) {
      return { success: false, id: '' }
    }

    set({ isProcessing: true })
    const invoice = invoiceNumber()
    const salePayload = {
      invoice_number: invoice,
      customer_name: state.customerName || null,
      total_amount: state.total(),
      tax_amount: state.taxAmount(),
      discount: state.discount,
      payment_method: paymentMethod,
      payment_breakup: options?.paymentBreakup,
      customer_id: options?.customerId,
      customer_phone: options?.customerPhone,
      points_redeemed: options?.pointsRedeemed ?? 0,
      coupon_code: options?.couponCode || null,
    }

    const itemPayload = state.cart.map((item) => ({
      product_id: item.product.id,
      quantity: item.quantity,
      unit_price: item.product.selling_price,
      total_price: item.product.selling_price * item.quantity,
    }))

    try {
      await api.post('/sales', {
        ...salePayload,
        user_id: userId,
        items: itemPayload,
      })
    } catch {
      await queueOfflineSale({
        id: crypto.randomUUID(),
        payload: { sale: salePayload, items: itemPayload },
        createdAt: new Date().toISOString(),
      })
      const queue = await getOfflineSales()
      set({ isProcessing: false, offlineQueueCount: queue.length })
      return { success: true, id: invoice }
    }

    state.clearCart()
    set({ isProcessing: false })
    return { success: true, id: invoice }
  },
}))
