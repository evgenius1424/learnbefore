import { expect, test } from 'vite-plus/test'
import { withState, type CollectedWord } from '../src/words/record'
import { afterReview, gaps, isDue, pickReview, reviewDeck } from '../src/words/review'

const day = 24 * 60 * 60 * 1000
const now = 2_000_000_000_000

test('picks at most ten due words', () => {
  const records = Array.from({ length: 14 }, (_, index) => word(`word${index}`, { daysAgo: 2 }))
  const deck = pickReview(records, now)
  expect(deck).toHaveLength(10)
  expect(new Set(deck).size).toBe(10)
})

test('puts the most overdue words first', () => {
  const records = [
    word('linger', { daysAgo: 9 }),
    word('frugal', { daysAgo: 30, box: 2 }),
    word('wary', { daysAgo: 12 }),
    word('terse', { daysAgo: 20, box: 3 }),
  ]
  expect(pickReview(records, now, 3)).toEqual(['en:wary', 'en:linger', 'en:frugal'])
})

test('puts struggling words first, then words read this week', () => {
  const records = [word('wary', { daysAgo: 40 }), word('linger', { daysAgo: 2 }), word('frugal', { daysAgo: 40, reviewedDaysAgo: 1.5 })]
  expect(pickReview(records, now)).toEqual(['en:frugal', 'en:linger', 'en:wary'])
})

test('tops up to five with the words closest to due', () => {
  const records = [word('linger', { daysAgo: 2 }), ...Array.from({ length: 6 }, (_, index) => word(`early${index}`, { daysAgo: index * 0.1, box: 2 }))]
  expect(pickReview(records, now)).toEqual(['en:linger', 'en:early5', 'en:early4', 'en:early3', 'en:early2'])
})

test('brings at most two known words back, and only when due', () => {
  const records = [
    word('wary', { daysAgo: 30, state: 'known' }),
    word('terse', { daysAgo: 200, state: 'known' }),
    word('frugal', { daysAgo: 300, state: 'known' }),
    word('aloof', { daysAgo: 400, state: 'known' }),
    word('linger', { daysAgo: 2 }),
  ]
  expect(new Set(pickReview(records, now))).toEqual(new Set(['en:aloof', 'en:frugal', 'en:linger']))
})

test('skips removed words', () => {
  const removed = { ...word('linger', { daysAgo: 2 }), deleted: true as const }
  expect(pickReview([removed], now)).toEqual([])
})

test('reviews the last language read when it has words due', () => {
  const records = [word('linger', { daysAgo: 2 }), word('Gelübde', { daysAgo: 20, language: 'de' }), word('Wehmut', { daysAgo: 20, language: 'de' })]
  expect(reviewDeck(records, 'en', now)).toEqual({ language: 'en', keys: ['en:linger'] })
})

test('switches to the language with words due', () => {
  const records = [word('linger', { daysAgo: 0 }), word('Gelübde', { daysAgo: 20, language: 'de' })]
  expect(reviewDeck(records, 'en', now)).toEqual({ language: 'de', keys: ['de:Gelübde'] })
})

test('stays with the last language when nothing is due', () => {
  const records = [word('linger', { daysAgo: 0 }), word('Gelübde', { daysAgo: 0, language: 'de' })]
  expect(reviewDeck(records, 'de', now)).toEqual({ language: 'de', keys: ['de:Gelübde'] })
})

test('has no deck without words', () => {
  expect(reviewDeck([], 'en', now)).toBeUndefined()
})

test('unsupported synced words stay out of review', () => {
  expect(reviewDeck([word('bonjour', { daysAgo: 20, language: 'fr' })], 'en', now)).toBeUndefined()
  expect(reviewDeck([word('bonjour', { daysAgo: 20, language: 'fr' }), word('linger', { daysAgo: 2 })], 'en', now)).toEqual({
    language: 'en',
    keys: ['en:linger'],
  })
})

test('a recent review counts as last shown', () => {
  expect(isDue(word('linger', { daysAgo: 40, reviewedDaysAgo: 0 }), now)).toBe(false)
  expect(isDue(word('linger', { daysAgo: 40 }), now)).toBe(true)
})

test('moves up a box only when due and not revealed', () => {
  const due = word('linger', { daysAgo: 4, box: 1 })
  const early = word('frugal', { daysAgo: 1, box: 1 })
  const top = word('wary', { daysAgo: 100, box: gaps.length - 1 })
  expect(afterReview(due, false, now)).toMatchObject({ box: 2, reviewedAt: now })
  expect(afterReview(early, false, now)).toBe(early)
  expect(afterReview(top, false, now).box).toBe(gaps.length - 1)
  expect(afterReview(due, true, now)).toMatchObject({ box: 0, reviewedAt: now })
  expect(afterReview(early, true, now)).toMatchObject({ box: 0, reviewedAt: now })
})

function word(
  lemma: string,
  {
    daysAgo = 0,
    box = 0,
    reviewedDaysAgo,
    state = 'seen',
    language = 'en',
  }: { daysAgo?: number; box?: number; reviewedDaysAgo?: number; state?: 'seen' | 'known'; language?: string },
): CollectedWord {
  const record = { ...withState(undefined, `${language}:${lemma}`, state, now - daysAgo * day), box }
  return reviewedDaysAgo === undefined ? record : { ...record, reviewedAt: now - reviewedDaysAgo * day }
}
