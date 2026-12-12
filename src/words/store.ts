import { request, write } from '../lib/database'
import { withState, wordKey, type CollectedWord, type WordState } from './record'

export interface WordStore {
  all(): Promise<CollectedWord[]>
  put(records: CollectedWord[]): Promise<void>
  update(keys: string[], change: (stored: CollectedWord | undefined) => CollectedWord | undefined): Promise<void>
}

export const localWords: WordStore = {
  async all() {
    await migrateFromLocalStorage()
    return request<CollectedWord[]>('words', 'readonly', (store) => store.getAll())
  },
  put(records) {
    return write(
      ['words'],
      (transaction) => {
        for (const record of records) transaction.objectStore('words').put(record)
      },
      records.map((record) => `word:${record.key}`),
    )
  },
  update(keys, change) {
    return write(
      ['words'],
      (transaction) => {
        const store = transaction.objectStore('words')
        for (const key of keys) {
          const found = store.get(key)
          found.onsuccess = () => {
            const next = change(found.result as CollectedWord | undefined)
            if (next) store.put(next)
          }
        }
      },
      keys.map((key) => `word:${key}`),
    )
  },
}

async function migrateFromLocalStorage() {
  const legacy = localStorage.getItem(legacyKey)
  if (!legacy) return
  const states = JSON.parse(legacy) as Record<string, WordState>
  const now = Date.now()
  await localWords.put(Object.entries(states).map(([lemma, state]) => withState(undefined, wordKey('en', lemma), state, now)))
  localStorage.removeItem(legacyKey)
}

const legacyKey = 'learnbefore.words'
