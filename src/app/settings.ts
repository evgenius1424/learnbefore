import { stamp } from '../lib/clock'
import { request, write } from '../lib/database'
import type { Language } from '../picker/lexicon'
import type { ComfortLevel } from '../picker/picker'

export type ComfortLevels = Partial<Record<Language, ComfortLevel>>

export interface Setting {
  key: string
  value: unknown
  updatedAt: number
}

export async function loadSettings(): Promise<Map<string, Setting>> {
  await migrateFromLocalStorage()
  const all = await request<Setting[]>('settings', 'readonly', (store) => store.getAll())
  return new Map(all.map((setting) => [setting.key, setting]))
}

export function levelKey(language: Language): string {
  return language === 'en' ? 'level' : `level:${language}`
}

export function saveSetting(key: string, value: unknown, updatedAt = stamp()): Promise<void> {
  return write(['settings'], (transaction) => transaction.objectStore('settings').put({ key, value, updatedAt }), [`setting:${key}`])
}

async function migrateFromLocalStorage() {
  const legacy = localStorage.getItem('learnbefore.level')
  if (legacy === null) return
  await saveSetting('level', JSON.parse(legacy), 0)
  localStorage.removeItem('learnbefore.level')
}
