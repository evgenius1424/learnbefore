import type { Language } from '../picker/lexicon'
import type { CollectedWord } from './record'
import { supportedLanguage } from '../books/language'

const day = 24 * 60 * 60 * 1000

export const deckSize = 10
export const deckMinimum = 5
export const knownLimit = 2
export const gaps = [1, 3, 7, 16, 35, 80].map((days) => days * day)
export const knownGap = 120 * day
export const recentReading = 7 * day

export function reviewDeck(records: CollectedWord[], lastLanguage: Language, now = Date.now()): { language: Language; keys: string[] } | undefined {
  const language = reviewLanguage(records, lastLanguage, now)
  if (!language) return undefined
  const keys = pickReview(
    records.filter((record) => record.language === language),
    now,
  )
  return keys.length ? { language, keys } : undefined
}

export function reviewLanguage(records: CollectedWord[], lastLanguage: Language, now = Date.now()): Language | undefined {
  const reviewable = records.filter((record) => supportedLanguage(record.language) && !record.deleted && (record.state === 'seen' || isDue(record, now)))
  const due = new Map<string, number>()
  for (const record of reviewable) if (isDue(record, now)) due.set(record.language, (due.get(record.language) ?? 0) + 1)
  if (due.has(lastLanguage)) return lastLanguage
  const busiest = [...due].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  if (busiest) return busiest[0] as Language
  const languages = new Set(reviewable.map((record) => record.language))
  if (languages.has(lastLanguage)) return lastLanguage
  return [...languages].sort()[0] as Language | undefined
}

export function pickReview(records: CollectedWord[], now = Date.now(), size = deckSize): string[] {
  const alive = records.filter((record) => !record.deleted)
  const due = alive.filter((record) => isDue(record, now)).sort((a, b) => order(a, b, now))
  const known = new Set(
    due
      .filter((record) => record.state === 'known')
      .slice(0, knownLimit)
      .map((record) => record.key),
  )
  const picked = due.filter((record) => record.state === 'seen' || known.has(record.key)).slice(0, size)
  const early = alive.filter((record) => record.state === 'seen' && !isDue(record, now)).sort((a, b) => overdue(b, now) - overdue(a, now))
  const topUp = early.slice(0, Math.max(Math.min(deckMinimum, size) - picked.length, 0))
  return [...picked, ...topUp].map((record) => record.key)
}

export function isDue(record: CollectedWord, now = Date.now()): boolean {
  return overdue(record, now) >= 1
}

export function isStruggling(record: CollectedWord): boolean {
  return record.state === 'seen' && record.box === 0 && record.reviewedAt !== undefined
}

export function afterReview(record: CollectedWord, revealed: boolean, now = Date.now()): CollectedWord {
  const due = isDue(record, now)
  const box = revealed ? 0 : due ? Math.min(record.box + 1, gaps.length - 1) : record.box
  const counts = revealed || due || record.state === 'known'
  return counts ? { ...record, box, reviewedAt: now } : record
}

function lastShown(record: CollectedWord): number {
  return Math.max(record.date, record.reviewedAt ?? 0)
}

function gap(record: CollectedWord): number {
  return record.state === 'known' ? knownGap : gaps[Math.min(Math.max(record.box, 0), gaps.length - 1)]
}

function overdue(record: CollectedWord, now: number): number {
  return (now - lastShown(record)) / gap(record)
}

function isRecentlyRead(record: CollectedWord, now: number): boolean {
  return now - record.date < recentReading
}

function order(a: CollectedWord, b: CollectedWord, now: number): number {
  if (isStruggling(a) !== isStruggling(b)) return isStruggling(a) ? -1 : 1
  if (isRecentlyRead(a, now) !== isRecentlyRead(b, now)) return isRecentlyRead(a, now) ? -1 : 1
  return overdue(b, now) - overdue(a, now)
}
