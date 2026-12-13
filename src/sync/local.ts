import type { Setting } from '../app/settings'
import { bookLanguage, needsSenses, toWire, type WireChapter } from '../books/cards'
import { supportedLanguage } from '../books/language'
import { forget } from '../books/shelf'
import type { BookInfo, Chapter } from '../books/model'
import { fillSenses } from '../books/picking'
import { changes, database, request, write } from '../lib/database'
import { observe } from '../lib/clock'
import { merge, sameWord, type CollectedWord } from '../words/record'

export interface SyncRecord {
  kind: string
  key: string
  data: unknown
  updatedAt: number
  deleted?: boolean
}

export interface Queued {
  id: string
  version: string
}

export async function queued(): Promise<Queued[]> {
  return request<Queued[]>('outbox', 'readonly', (store) => store.getAll())
}

export async function outgoing(entries: Queued[]): Promise<SyncRecord[]> {
  const records = await Promise.all(entries.map((entry) => read(entry.id)))
  return records.filter((record): record is SyncRecord => Boolean(record))
}

export async function settle(sent: Queued[]): Promise<void> {
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('outbox', 'readwrite')
    const store = transaction.objectStore('outbox')
    for (const entry of sent) {
      const current = store.get(entry.id)
      current.onsuccess = () => {
        if ((current.result as Queued | undefined)?.version === entry.version) store.delete(entry.id)
      }
    }
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
}

export async function queueEverything(): Promise<void> {
  const ids = (await Promise.all(syncedStores.map(async ([name, kind]) => (await keys(name)).map((key) => `${kind}:${key}`)))).flat()
  const all = [...ids, ...(await keys('extras'))]
  if (all.length) await write([], () => {}, all)
}

export async function clearOutbox(): Promise<void> {
  await write(['outbox'], (transaction) => transaction.objectStore('outbox').clear())
}

export async function receive(records: SyncRecord[]): Promise<Set<string>> {
  const changed = new Set<string>()
  for (const record of records) if (await apply(record)) changed.add(record.kind)
  if (changed.size) changes.dispatchEvent(new CustomEvent('synced', { detail: changed }))
  return changed
}

async function read(id: string): Promise<SyncRecord | undefined> {
  const split = id.indexOf(':')
  const kind = id.slice(0, split)
  const key = id.slice(split + 1)
  if (kind === 'word') {
    const word = await request<CollectedWord | undefined>('words', 'readonly', (store) => store.get(key))
    if (!word) return undefined
    const { key: _key, updatedAt, deleted, ...data } = word
    return { kind, key, data, updatedAt, deleted: Boolean(deleted) }
  }
  if (kind === 'book') {
    const info = await request<BookInfo | undefined>('shelf', 'readonly', (store) => store.get(key))
    if (!info) return undefined
    const contents = info.deleted ? undefined : await request<{ chapters: Chapter[] } | undefined>('chapters', 'readonly', (store) => store.get(key))
    const { id: _id, updatedAt, deleted, ...rest } = info
    return { kind, key, data: { ...rest, chapters: toWire(contents?.chapters ?? []) }, updatedAt: updatedAt ?? info.added, deleted: Boolean(deleted) }
  }
  if (kind === 'setting') {
    const setting = await request<Setting | undefined>('settings', 'readonly', (store) => store.get(key))
    return setting && { kind, key, data: { value: setting.value }, updatedAt: setting.updatedAt }
  }
  const extra = await request<(SyncRecord & { id: string }) | undefined>('extras', 'readonly', (store) => store.get(id))
  if (!extra) return undefined
  const { id: _id, ...record } = extra
  return record
}

async function apply(remote: SyncRecord): Promise<boolean> {
  if (remote.kind === 'word') {
    const { lemma, language, state, date, box, reviewedAt, born } = remote.data as CollectedWord
    const incoming: CollectedWord = { key: remote.key, lemma, language, state, date, box, updatedAt: remote.updatedAt }
    if (reviewedAt !== undefined) incoming.reviewedAt = reviewedAt
    if (born !== undefined) incoming.born = born
    observe(remote.updatedAt, reviewedAt, born)
    if (remote.deleted) incoming.deleted = true
    let changed = false
    await write(['words'], (transaction) => {
      const store = transaction.objectStore('words')
      const found = store.get(remote.key)
      found.onsuccess = () => {
        const local = found.result as CollectedWord | undefined
        const merged = local ? merge(incoming, local) : incoming
        if (local && sameWord(merged, local)) return
        changed = true
        store.put(merged)
      }
    })
    return changed
  }
  if (remote.kind === 'book') {
    observe(remote.updatedAt)
    const local = await request<BookInfo | undefined>('shelf', 'readonly', (store) => store.get(remote.key))
    if (local && (local.updatedAt ?? local.added) > remote.updatedAt) return false
    const { chapters: wire, ...rest } = remote.data as Omit<BookInfo, 'id'> & { chapters: WireChapter[] }
    const supported = supportedLanguage(rest.language ?? 'en')
    const chapters = remote.deleted
      ? []
      : !supported
        ? wire.map(({ name, words }) => ({ name, words: [], unknown: words.map(({ lemma, surface, partOfSpeech }) => ({ lemma, surface, partOfSpeech })) }))
        : needsSenses(wire)
          ? await fillSenses(wire, bookLanguage(rest), rest.level)
          : (wire as Chapter[])
    const info: BookInfo = { ...rest, id: remote.key, updatedAt: remote.updatedAt, ...(remote.deleted ? { deleted: true as const } : {}) }
    let changed = false
    await write(['shelf', 'chapters', 'texts'], (transaction) => {
      const found = transaction.objectStore('shelf').get(remote.key)
      found.onsuccess = () => {
        const current = found.result as BookInfo | undefined
        if (current && (current.updatedAt ?? current.added) >= remote.updatedAt) return
        changed = true
        transaction.objectStore('shelf').put(info)
        if (remote.deleted) {
          transaction.objectStore('chapters').delete(remote.key)
          transaction.objectStore('texts').delete(remote.key)
        } else transaction.objectStore('chapters').put({ id: remote.key, chapters })
      }
    })
    if (changed) forget(remote.key)
    return changed
  }
  if (remote.kind === 'setting') {
    observe(remote.updatedAt)
    const local = await request<Setting | undefined>('settings', 'readonly', (store) => store.get(remote.key))
    if (local && local.updatedAt > remote.updatedAt) return false
    const value = (remote.data as { value: unknown }).value
    await write(['settings'], (transaction) => transaction.objectStore('settings').put({ key: remote.key, value, updatedAt: remote.updatedAt }))
    return true
  }
  const id = `${remote.kind}:${remote.key}`
  const local = await request<SyncRecord | undefined>('extras', 'readonly', (store) => store.get(id))
  if (local && local.updatedAt > remote.updatedAt) return false
  await write(['extras'], (transaction) => transaction.objectStore('extras').put({ ...remote, id }))
  return true
}

function keys(name: string): Promise<string[]> {
  return request<string[]>(name, 'readonly', (store) => store.getAllKeys())
}

const syncedStores = [
  ['words', 'word'],
  ['shelf', 'book'],
  ['settings', 'setting'],
] as const
