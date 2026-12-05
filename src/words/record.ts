export type WordState = 'seen' | 'known'

export interface WordRecord {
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

export const bookLanguage = 'en'

export function wordKey(language: string, lemma: string): string {
  return `${language}:${lemma}`
}

export function withState(record: WordRecord | undefined, lemma: string, state: WordState | undefined, now = Date.now()): WordRecord {
  const base = record ?? { key: wordKey(bookLanguage, lemma), lemma, language: bookLanguage, state: 'seen', date: now, box: 0, updatedAt: now }
  if (!state) return { ...base, state: 'seen', box: 0, reviewedAt: undefined, updatedAt: now, deleted: true }
  const { deleted, ...alive } = base
  return { ...alive, state, date: deleted ? now : alive.date, updatedAt: now }
}

export function merge(a: WordRecord, b: WordRecord): WordRecord {
  const latest = b.updatedAt > a.updatedAt || (b.updatedAt === a.updatedAt && rank(b) > rank(a)) ? b : a
  const reviewed = (b.reviewedAt ?? 0) > (a.reviewedAt ?? 0) ? b : a
  if (latest.deleted) return latest
  return { ...latest, date: Math.max(a.date, b.date), box: reviewed.box, reviewedAt: reviewed.reviewedAt }
}

export function statesByLemma(records: Iterable<WordRecord>): Record<string, WordState> {
  const states: Record<string, WordState> = {}
  for (const record of records) if (!record.deleted && record.language === bookLanguage) states[record.lemma] = record.state
  return states
}

function rank(record: WordRecord): number {
  if (record.deleted) return 0
  return record.state === 'known' ? 2 : 1
}
