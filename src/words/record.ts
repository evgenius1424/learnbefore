import type { Language } from '../picker/lexicon'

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
  if (!state) return { ...base, state: 'seen', box: 0, reviewedAt: undefined, updatedAt: now, deleted: true }
  const { deleted, ...alive } = base
  if (state === 'seen' && alive.state === 'known' && !deleted) return { ...alive, state, box: 0, reviewedAt: now, updatedAt: now }
  return { ...alive, state, date: deleted ? now : alive.date, updatedAt: now }
}

export function merge(a: CollectedWord, b: CollectedWord): CollectedWord {
  const latest = b.updatedAt > a.updatedAt || (b.updatedAt === a.updatedAt && rank(b) > rank(a)) ? b : a
  const reviewed = (b.reviewedAt ?? 0) > (a.reviewedAt ?? 0) ? b : a
  if (latest.deleted) return latest
  return { ...latest, date: Math.max(a.date, b.date), box: reviewed.box, reviewedAt: reviewed.reviewedAt }
}

export function statesByKey(records: Iterable<CollectedWord>): Record<string, WordState> {
  const states: Record<string, WordState> = {}
  for (const record of records) if (!record.deleted) states[record.key] = record.state
  return states
}

export function statesIn(states: Record<string, WordState>, language: Language): Record<string, WordState> {
  const prefix = wordKey(language, '')
  const found: Record<string, WordState> = {}
  for (const key in states) if (key.startsWith(prefix)) found[key.slice(prefix.length)] = states[key]
  return found
}

function rank(record: CollectedWord): number {
  if (record.deleted) return 0
  return record.state === 'known' ? 2 : 1
}

export function sharedSpellings(words: Iterable<{ lemma: string; language?: Language }>): Set<string> {
  const languages = new Map<string, Set<string>>()
  for (const word of words) {
    const spelling = word.lemma.toLowerCase()
    languages.set(spelling, (languages.get(spelling) ?? new Set()).add(word.language ?? 'en'))
  }
  return new Set([...languages].filter(([, found]) => found.size > 1).map(([spelling]) => spelling))
}
