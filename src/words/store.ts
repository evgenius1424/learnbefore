import { database, request } from '../lib/database'
import { withState, type WordRecord, type WordState } from './record'

export interface WordStore {
  all(): Promise<WordRecord[]>
  put(records: WordRecord[]): Promise<void>
}

export const localWords: WordStore = {
  async all() {
    await migrateFromLocalStorage()
    return request<WordRecord[]>('words', 'readonly', (store) => store.getAll())
  },
  async put(records) {
    const db = await database()
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('words', 'readwrite')
      const store = transaction.objectStore('words')
      for (const record of records) store.put(record)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
  },
}

async function migrateFromLocalStorage() {
  const legacy = localStorage.getItem(legacyKey)
  if (!legacy) return
  const states = JSON.parse(legacy) as Record<string, WordState>
  const now = Date.now()
  await localWords.put(Object.entries(states).map(([lemma, state]) => withState(undefined, lemma, state, now)))
  localStorage.removeItem(legacyKey)
}

const legacyKey = 'learnbefore.words'
