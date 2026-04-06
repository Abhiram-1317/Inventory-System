import { useEffect } from 'react'
import { useInventoryStore } from '../stores/useInventoryStore'

export function useRealtimeStock() {
  const fetchProducts = useInventoryStore((state) => state.fetchProducts)

  useEffect(() => {
    fetchProducts().catch(() => undefined)

    const intervalId = window.setInterval(() => {
      fetchProducts().catch(() => undefined)
    }, 15000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [fetchProducts])
}
