import { create } from 'zustand'
import { api } from '../lib/api'
import type { InventoryFilters, Product } from '../types'

interface InventoryState {
  products: Product[]
  loading: boolean
  error: string | null
  filters: InventoryFilters
  setFilters: (partial: Partial<InventoryFilters>) => void
  fetchProducts: () => Promise<void>
  createProduct: (payload: Omit<Product, 'id' | 'updated_at'>) => Promise<void>
  updateProduct: (id: string, payload: Partial<Product>) => Promise<void>
  deleteProduct: (id: string) => Promise<void>
  visibleProducts: () => Product[]
}

const defaultFilters: InventoryFilters = {
  query: '',
  category: '',
  lowStockOnly: false,
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  products: [],
  loading: false,
  error: null,
  filters: defaultFilters,
  setFilters(partial) {
    set({ filters: { ...get().filters, ...partial } })
  },
  async fetchProducts() {
    set({ loading: true, error: null })
    try {
      const data = await api.get<Product[]>('/products')
      set({ products: data ?? [], loading: false })
    } catch (error) {
      set({ loading: false, error: (error as Error).message })
    }
  },
  async createProduct(payload) {
    try {
      await api.post('/products', payload)
      await get().fetchProducts()
    } catch (error) {
      set({ error: (error as Error).message })
      return
    }
  },
  async updateProduct(id, payload) {
    try {
      await api.put(`/products/${id}`, payload)
      await get().fetchProducts()
    } catch (error) {
      set({ error: (error as Error).message })
      return
    }
  },
  async deleteProduct(id) {
    try {
      await api.delete(`/products/${id}`)
      await get().fetchProducts()
    } catch (error) {
      set({ error: (error as Error).message })
      return
    }
  },
  visibleProducts() {
    const { products, filters } = get()
    return products.filter((product) => {
      const queryMatch =
        filters.query.length === 0 ||
        product.name.toLowerCase().includes(filters.query.toLowerCase()) ||
        product.sku.toLowerCase().includes(filters.query.toLowerCase()) ||
        (product.barcode ?? '').toLowerCase().includes(filters.query.toLowerCase())
      const categoryMatch = filters.category.length === 0 || product.category === filters.category
      const stockMatch = !filters.lowStockOnly || product.stock_quantity <= product.reorder_level
      return queryMatch && categoryMatch && stockMatch
    })
  },
}))
