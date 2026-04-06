export type UserRole = 'admin' | 'manager' | 'cashier'

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: UserRole
  avatar_url: string | null
  created_at: string
}

export interface Customer {
  id: string
  name: string | null
  phone: string
  email: string | null
  loyalty_points: number
  loyalty_tier: 'bronze' | 'silver' | 'gold' | 'platinum'
  created_at: string
}

export interface CustomerLoyaltyEntry {
  id: string
  sale_id: string | null
  invoice_number: string | null
  points_delta: number
  reason: string
  created_at: string
}

export interface CustomerHistory {
  customer: Customer
  sales: Array<Sale & { items: Array<{ id: string; product_id: string; product_name: string; quantity: number; unit_price: number; total_price: number }> }>
  loyalty_ledger: CustomerLoyaltyEntry[]
}

export interface Coupon {
  id: string
  code: string
  name: string | null
  discount_type: 'fixed' | 'percent'
  discount_value: number
  min_order_total: number
  max_discount: number | null
  usage_limit: number | null
  used_count: number
  is_active: boolean
  valid_from: string | null
  valid_to: string | null
  created_at: string
}

export interface CouponValidation {
  coupon: Coupon
  discount_amount: number
}

export interface CouponRedemptionEntry {
  id: string
  coupon_id: string
  sale_id: string
  invoice_number: string
  discount_applied: number
  created_at: string
}

export interface CouponAnalytics {
  counts: {
    total: number
    active_now: number
    upcoming: number
    expired: number
    inactive: number
  }
  redemptions_total: number
  discount_given_total: number
  top_coupons: Array<{
    coupon_id: string
    code: string
    redemptions: number
    discount_total: number
  }>
}

export interface Product {
  id: string
  sku: string
  name: string
  description: string | null
  category: string | null
  barcode: string | null
  cost_price: number
  selling_price: number
  gst_rate: number
  stock_quantity: number
  reorder_level: number
  image_url: string | null
  created_by: string
  updated_at: string
}

export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT'

export interface StockMovement {
  id: string
  product_id: string
  type: StockMovementType
  quantity: number
  reference_id: string | null
  notes: string | null
  user_id: string
  created_at: string
}

export type PaymentMethod = 'cash' | 'card' | 'upi' | 'split'

export interface Sale {
  id: string
  invoice_number: string
  customer_name: string | null
  total_amount: number
  tax_amount: number
  discount: number
  payment_method: PaymentMethod
  user_id: string
  created_at: string
}

export interface SaleItem {
  id: string
  sale_id: string
  product_id: string
  quantity: number
  unit_price: number
  total_price: number
}

export interface Supplier {
  id: string
  name: string
  contact: string | null
  email: string | null
  address: string | null
  payment_terms: string | null
}

export interface ReorderSuggestion {
  product_id: string
  sku: string
  name: string
  stock_quantity: number
  reorder_level: number
  suggested_qty: number
  estimated_unit_cost: number
  estimated_cost: number
}

export interface PurchaseOrderItem {
  id: string
  product_id: string
  product_name: string
  quantity_ordered: number
  quantity_received: number
  unit_cost: number
  line_total: number
}

export interface PurchaseOrder {
  id: string
  po_number: string
  supplier_id: string
  supplier_name: string
  status: 'draft' | 'received'
  expected_total: number
  created_by: string
  created_at: string
  items: PurchaseOrderItem[]
}

export interface ProfitSummary {
  totals: {
    revenue: number
    cost: number
    profit: number
    margin_percent: number
  }
  by_category: Array<{
    category: string
    revenue: number
    cost: number
    profit: number
  }>
  trend: {
    daily: Array<{ period: string; profit: number }>
    weekly: Array<{ period: string; profit: number }>
    monthly: Array<{ period: string; profit: number }>
  }
  performers: {
    best: Array<{ product_id: string; name: string; profit: number; units: number }>
    worst: Array<{ product_id: string; name: string; profit: number; units: number }>
    dead_stock: Array<{ product_id: string; name: string; sku: string; stock_quantity: number; units_sold: number }>
  }
}

export interface ProductBatch {
  id: string
  product_id: string
  product_name: string
  batch_code: string | null
  manufacturing_date: string | null
  expiry_date: string | null
  quantity_available: number
  unit_cost: number
  created_at: string
}

export interface ExpiryAlert extends ProductBatch {
  days_left: number
  suggested_discount_percent: number
}

export interface CartItem {
  product: Product
  quantity: number
}

export interface InventoryFilters {
  query: string
  category: string
  lowStockOnly: boolean
}
