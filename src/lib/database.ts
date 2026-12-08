export const changes = new EventTarget()

export function database(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('learnbefore', 4)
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

export async function write(names: string[], run: (transaction: IDBTransaction) => void, queued: string[] = []): Promise<void> {
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(queued.length ? [...names, 'outbox'] : names, 'readwrite')
    run(transaction)
    for (const id of queued) transaction.objectStore('outbox').put({ id, version: crypto.randomUUID() })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
  if (queued.length) changes.dispatchEvent(new Event('queued'))
}

const stores = [
  ['shelf', 'id'],
  ['chapters', 'id'],
  ['words', 'key'],
  ['settings', 'key'],
  ['outbox', 'id'],
  ['extras', 'id'],
  ['texts', 'id'],
] as const

let opened: Promise<IDBDatabase> | undefined
