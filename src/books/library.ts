import type { Book, BookInfo } from './model'

export async function loadShelf(): Promise<BookInfo[]> {
  await migrateFromLocalStorage()
  const shelf = await request<BookInfo[]>('shelf', 'readonly', (store) => store.getAll())
  return shelf.sort((a, b) => b.added - a.added)
}

export function loadBook(id: string): Promise<Book | undefined> {
  const cached = books.get(id)
  if (cached) return cached
  const loading = Promise.all([
    request<BookInfo | undefined>('shelf', 'readonly', (store) => store.get(id)),
    request<{ id: string; chapters: Book['chapters'] } | undefined>('chapters', 'readonly', (store) => store.get(id)),
  ]).then(([info, contents]) => {
    if (!info || !contents) return undefined
    const book = { ...info, chapters: contents.chapters }
    settled.set(id, book)
    return book
  })
  books.set(id, loading)
  return loading
}

export function cachedBook(id: string): Book | undefined {
  return settled.get(id)
}

export async function loadAllBooks(shelf: BookInfo[]): Promise<Book[]> {
  const all = await Promise.all(shelf.map((info) => loadBook(info.id)))
  return all.filter((book): book is Book => Boolean(book))
}

export async function saveBook(book: Book): Promise<void> {
  const { chapters, ...info } = book
  books.set(book.id, Promise.resolve(book))
  settled.set(book.id, book)
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['shelf', 'chapters'], 'readwrite')
    transaction.objectStore('shelf').put(info)
    transaction.objectStore('chapters').put({ id: book.id, chapters })
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
}

export async function removeBook(id: string): Promise<void> {
  books.delete(id)
  settled.delete(id)
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['shelf', 'chapters'], 'readwrite')
    transaction.objectStore('shelf').delete(id)
    transaction.objectStore('chapters').delete(id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
}

const books = new Map<string, Promise<Book | undefined>>()
const settled = new Map<string, Book>()
let opened: Promise<IDBDatabase> | undefined

function database(): Promise<IDBDatabase> {
  opened ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('learnbefore', 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('shelf', { keyPath: 'id' })
      open.result.createObjectStore('chapters', { keyPath: 'id' })
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
  return opened
}

async function request<T>(name: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const pending = run(db.transaction(name, mode).objectStore(name))
    pending.onsuccess = () => resolve(pending.result as T)
    pending.onerror = () => reject(pending.error)
  })
}

async function migrateFromLocalStorage() {
  const legacy = localStorage.getItem('learnbefore.books')
  if (!legacy) return
  const old = JSON.parse(legacy) as Omit<Book, 'added'>[]
  const now = Date.now()
  for (const [index, book] of old.entries()) await saveBook({ ...book, added: now - index })
  localStorage.removeItem('learnbefore.books')
}
