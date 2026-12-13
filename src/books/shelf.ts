import { stamp } from '../lib/clock'
import { request, write } from '../lib/database'
import type { Book, BookInfo } from './model'
import type { BookText } from './text'
import { supportedLanguage } from './language'

export async function loadShelf(): Promise<BookInfo[]> {
  await migrateFromLocalStorage()
  const shelf = await request<BookInfo[]>('shelf', 'readonly', (store) => store.getAll())
  return shelf.filter((book) => !book.deleted && supportedLanguage(book.language ?? 'en')).sort((a, b) => b.added - a.added)
}

export function loadBook(id: string): Promise<Book | undefined> {
  const cached = books.get(id)
  if (cached) return cached
  const loading = Promise.all([
    request<BookInfo | undefined>('shelf', 'readonly', (store) => store.get(id)),
    request<{ id: string; chapters: Book['chapters'] } | undefined>('chapters', 'readonly', (store) => store.get(id)),
  ]).then(([info, contents]) => {
    if (!info || info.deleted || !contents || !supportedLanguage(info.language ?? 'en')) return undefined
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

export async function saveBook(book: Book, options: { text?: BookText; version?: number } = {}): Promise<boolean> {
  const { chapters, ...info } = book
  const stamped = { ...info, updatedAt: stamp() }
  let saved = options.version === undefined
  await write(
    ['shelf', 'chapters', 'texts'],
    (transaction) => {
      const store = () => {
        saved = true
        transaction.objectStore('shelf').put(stamped)
        transaction.objectStore('chapters').put({ id: book.id, chapters })
        if (options.text) transaction.objectStore('texts').put({ id: book.id, text: options.text })
      }
      if (options.version === undefined) return store()
      const found = transaction.objectStore('shelf').get(book.id)
      found.onsuccess = () => {
        const current = found.result as BookInfo | undefined
        if (current && !current.deleted && (current.updatedAt ?? current.added) === options.version) store()
      }
    },
    [`book:${book.id}`],
  )
  if (saved) remember({ ...stamped, chapters })
  return saved
}

export async function bookVersion(id: string): Promise<number | undefined> {
  const stored = await request<BookInfo | undefined>('shelf', 'readonly', (store) => store.get(id))
  return stored && !stored.deleted ? (stored.updatedAt ?? stored.added) : undefined
}

export async function loadText(id: string): Promise<BookText | undefined> {
  const stored = await request<{ id: string; text: BookText } | undefined>('texts', 'readonly', (store) => store.get(id))
  return stored?.text
}

export async function removeBook(id: string): Promise<void> {
  const info = await request<BookInfo | undefined>('shelf', 'readonly', (store) => store.get(id))
  forget(id)
  if (!info) return
  await write(
    ['shelf', 'chapters', 'texts'],
    (transaction) => {
      transaction.objectStore('shelf').put({ ...info, updatedAt: stamp(), deleted: true })
      transaction.objectStore('chapters').delete(id)
      transaction.objectStore('texts').delete(id)
    },
    [`book:${id}`],
  )
}

export function remember(book: Book) {
  books.set(book.id, Promise.resolve(book))
  settled.set(book.id, book)
}

export function forget(id: string) {
  books.delete(id)
  settled.delete(id)
}

const books = new Map<string, Promise<Book | undefined>>()
const settled = new Map<string, Book>()

async function migrateFromLocalStorage() {
  const legacy = localStorage.getItem('learnbefore.books')
  if (!legacy) return
  const old = JSON.parse(legacy) as Omit<Book, 'added'>[]
  const now = Date.now()
  for (const [index, book] of old.entries()) await saveBook({ ...book, added: now - index })
  localStorage.removeItem('learnbefore.books')
}
