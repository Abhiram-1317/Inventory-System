import { openDB } from 'idb'

export interface OfflineSaleQueueItem {
  id: string
  payload: Record<string, unknown>
  createdAt: string
}

const DB_NAME = 'inventory-offline'
const STORE_NAME = 'salesQueue'

export async function getDB() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    },
  })
}

export async function queueOfflineSale(item: OfflineSaleQueueItem) {
  const db = await getDB()
  await db.put(STORE_NAME, item)
}

export async function getOfflineSales(): Promise<OfflineSaleQueueItem[]> {
  const db = await getDB()
  return db.getAll(STORE_NAME)
}

export async function clearOfflineSale(id: string) {
  const db = await getDB()
  await db.delete(STORE_NAME, id)
}
