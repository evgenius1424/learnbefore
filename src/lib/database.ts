export const changes = new EventTarget()

export function database(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('learnbefore', 5)
    open.onupgradeneeded = (event) => {
      for (const [name, keyPath] of stores) {
        if (!open.result.objectStoreNames.contains(name)) open.result.createObjectStore(name, { keyPath })
      }
      if (event.oldVersion > 0 && event.oldVersion < 5) {
        const meta = open.transaction!.objectStore('meta')
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith(cursorPrefix)) meta.put({ key, value: Number(localStorage.getItem(key)) })
        }
      }
    }
    open.onsuccess = () => {
      open.result.onversionchange = () => {
        open.result.close()
        opened = undefined
      }
      resolve(open.result)
    }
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
  if (names.some((name) => name !== 'meta')) localWrites += 1
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(queued.length ? [...names, 'outbox'] : names, 'readwrite')
    run(transaction)
    for (const id of queued) transaction.objectStore('outbox').put({ id, version: crypto.randomUUID() })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
  if (names.some((name) => name !== 'meta')) channel?.postMessage('changed')
  if (queued.length) changes.dispatchEvent(new Event('queued'))
}

export function writeCount(): number {
  return localWrites
}

export async function readMeta<T>(key: string): Promise<T | undefined> {
  const stored = await request<{ key: string; value: T } | undefined>('meta', 'readonly', (store) => store.get(key))
  return stored?.value
}

export function writeMeta(key: string, value: unknown): Promise<void> {
  return write(['meta'], (transaction) => {
    if (value === undefined) transaction.objectStore('meta').delete(key)
    else transaction.objectStore('meta').put({ key, value })
  })
}

export const cursorPrefix = 'learnbefore.sync.v2.'

const stores = [
  ['shelf', 'id'],
  ['chapters', 'id'],
  ['words', 'key'],
  ['settings', 'key'],
  ['outbox', 'id'],
  ['extras', 'id'],
  ['texts', 'id'],
  ['meta', 'key'],
] as const

let opened: Promise<IDBDatabase> | undefined
let localWrites = 0

const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('learnbefore')
if (channel) channel.onmessage = () => changes.dispatchEvent(new CustomEvent('synced', { detail: new Set(['word', 'book', 'setting']) }))
