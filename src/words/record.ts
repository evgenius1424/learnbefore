import type { Language } from '../picker/lexicon'
import { supportedLanguage } from '../books/language'

export type WordState = 'seen' | 'known'

export interface CollectedWord {
  key: string
  lemma: string
  language: string
  state: WordState
  date: number
  box: number
  reviewedAt?: number
  updatedAt: number
  born?: number
  deleted?: true
}

export function wordKey(language: string, lemma: string): string {
  return `${language}:${lemma}`
}

export function keyOf(word: { lemma: string; language?: Language }): string {
  return wordKey(word.language ?? 'en', word.lemma)
}

export function withState(record: CollectedWord | undefined, key: string, state: WordState | undefined, now = Date.now()): CollectedWord {
  const split = key.indexOf(':')
  const [language, lemma] = [key.slice(0, split), key.slice(split + 1)]
  const base = record ?? { key, lemma, language, state: 'seen', date: now, box: 0, updatedAt: now }
  if (!state) {
    const { reviewedAt: _reviewedAt, ...rest } = base
    return { ...rest, state: 'seen', box: 0, updatedAt: now, born: now, deleted: true }
  }
  const { deleted, ...alive } = base
  if (deleted) {
    const { reviewedAt: _reviewedAt, ...fresh } = alive
    return { ...fresh, state, date: now, box: 0, updatedAt: now, born: now }
  }
  if (state === 'seen' && alive.state === 'known') return { ...alive, state, box: 0, reviewedAt: now, updatedAt: now }
  return { ...alive, state, updatedAt: now }
}

export function merge(a: CollectedWord, b: CollectedWord): CollectedWord {
  const latest = b.updatedAt > a.updatedAt || (b.updatedAt === a.updatedAt && rank(b) > rank(a)) ? b : a
  const reviewed = later([born(b), b.reviewedAt ?? -1, b.box], [born(a), a.reviewedAt ?? -1, a.box]) ? b : a
  const dated = later([born(b), b.date], [born(a), a.date]) ? b : a
  const { reviewedAt: _reviewedAt, born: _born, ...rest } = latest
  const merged: CollectedWord = { ...rest, date: dated.date, box: reviewed.box }
  if (reviewed.reviewedAt !== undefined) merged.reviewedAt = reviewed.reviewedAt
  const epoch = Math.max(born(a), born(b))
  if (epoch > 0) merged.born = epoch
  return merged
}

export function sameWord(a: CollectedWord, b: CollectedWord): boolean {
  const fields = ['key', 'lemma', 'language', 'state', 'date', 'box', 'reviewedAt', 'updatedAt', 'born', 'deleted'] as const
  return fields.every((field) => a[field] === b[field])
}

function born(record: CollectedWord): number {
  return record.born ?? 0
}

function later(a: number[], b: number[]): boolean {
  for (let index = 0; index < a.length; index++) if (a[index] !== b[index]) return a[index] > b[index]
  return false
}

export function statesByKey(records: Iterable<CollectedWord>): Record<string, WordState> {
  const states: Record<string, WordState> = {}
  for (const record of records) if (!record.deleted && supportedLanguage(record.language)) states[record.key] = record.state
  return states
}

export function statesIn(states: Record<string, WordState>, language: Language): Record<string, WordState> {
  const prefix = wordKey(language, '')
  const found: Record<string, WordState> = {}
  for (const key in states) if (key.startsWith(prefix)) found[key.slice(prefix.length)] = states[key]
  return found
}

function rank(record: CollectedWord): number {
  return (record.deleted ? 0 : 2) + (record.state === 'known' ? 1 : 0)
}

export function sharedSpellings(words: Iterable<{ lemma: string; language?: Language }>): Set<string> {
  const languages = new Map<string, Set<string>>()
  for (const word of words) {
    const spelling = word.lemma.toLowerCase()
    languages.set(spelling, (languages.get(spelling) ?? new Set()).add(word.language ?? 'en'))
  }
  return new Set([...languages].filter(([, found]) => found.size > 1).map(([spelling]) => spelling))
}
