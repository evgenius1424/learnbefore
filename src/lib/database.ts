export function database(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('learnbefore', 2)
    open.onupgradeneeded = () => {
      for (const [name, keyPath] of stores) {
        if (!open.result.objectStoreNames.contains(name)) open.result.createObjectStore(name, { keyPath })
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
  return opened
}

export async function request<T>(name: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const pending = run(db.transaction(name, mode).objectStore(name))
    pending.onsuccess = () => resolve(pending.result as T)
    pending.onerror = () => reject(pending.error)
  })
}

const stores = [
  ['shelf', 'id'],
  ['chapters', 'id'],
  ['words', 'key'],
] as const

let opened: Promise<IDBDatabase> | undefined
