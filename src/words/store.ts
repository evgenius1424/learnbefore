import { request, write } from '../lib/database'
import { withState, wordKey, type CollectedWord, type WordState } from './record'

export interface WordStore {
  all(): Promise<CollectedWord[]>
  put(records: CollectedWord[]): Promise<void>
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
