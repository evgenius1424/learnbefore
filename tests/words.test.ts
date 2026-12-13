import { expect, test } from 'vite-plus/test'
import { merge, statesByKey, withState, type CollectedWord } from '../src/words/record'

test('a new word gets a stable key and timestamps', () => {
  expect(withState(undefined, 'en:trudge', 'seen', 5)).toEqual({
    key: 'en:trudge',
    lemma: 'trudge',
    language: 'en',
    state: 'seen',
    date: 5,
    box: 0,
    updatedAt: 5,
  })
})

test('clearing a word leaves a tombstone that a later mark revives', () => {
  const removed = withState(withState(undefined, 'en:trudge', 'known', 1), 'en:trudge', undefined, 2)
  expect(removed).toMatchObject({ state: 'seen', updatedAt: 2, deleted: true })
  expect(statesByKey([removed])).toEqual({})
  const revived = withState(removed, 'en:trudge', 'seen', 3)
  expect(revived.deleted).toBeUndefined()
  expect(statesByKey([revived])).toEqual({ 'en:trudge': 'seen' })
})

test('unsupported synced words stay stored but out of visible word states', () => {
  const french = withState(undefined, 'fr:bonjour', 'seen', 1)
  const russian = withState(undefined, 'ru:сумерки', 'seen', 1)
  expect(statesByKey([french, russian])).toEqual({ 'ru:сумерки': 'seen' })
})

test('the later change wins the state, the later review wins the box', () => {
  const phone = { ...withState(undefined, 'en:trudge', 'seen', 1), box: 3, reviewedAt: 4 }
  const web = withState(withState(undefined, 'en:trudge', 'seen', 1), 'en:trudge', 'known', 6)
  const merged = merge(phone, web)
  expect(merged).toMatchObject({ state: 'known', box: 3, reviewedAt: 4, updatedAt: 6 })
  expect(merge(web, phone)).toEqual(merged)
})

test('a tie prefers known, then seen, then deleted', () => {
  const seen = withState(undefined, 'en:trudge', 'seen', 1)
  const known = withState(undefined, 'en:trudge', 'known', 1)
  expect(merge(seen, known).state).toBe('known')
  expect(merge(known, seen).state).toBe('known')
})

test('"I don\'t know it yet" starts the word over like on the iPhone', () => {
  const known = { ...withState(undefined, 'en:trudge', 'known', 1), box: 2, reviewedAt: 1 }
  expect(withState(known, 'en:trudge', 'seen', 5)).toMatchObject({ state: 'seen', box: 0, reviewedAt: 5, updatedAt: 5 })
})

test('merge gives the same result in any order', () => {
  const copies: CollectedWord[] = []
  for (const state of ['seen', 'known'] as const)
    for (const deleted of [false, true])
      for (const updatedAt of [1, 2])
        for (const born of [undefined, 1])
          for (const [box, reviewedAt] of [
            [0, undefined],
            [1, 2],
            [2, 2],
          ] as const) {
            const copy: CollectedWord = { key: 'en:k', lemma: 'k', language: 'en', state, date: updatedAt + box, box, updatedAt }
            if (reviewedAt !== undefined) copy.reviewedAt = reviewedAt
            if (born !== undefined) copy.born = born
            if (deleted) copy.deleted = true
            copies.push(copy)
          }
  for (const a of copies)
    for (const b of copies) {
      expect(merge(a, b)).toEqual(merge(b, a))
      for (const c of copies) expect(merge(merge(a, b), c)).toEqual(merge(a, merge(b, c)))
    }
})

test('a deleted and re-read word starts at box 0 on every device', () => {
  const reviewed = { ...withState(undefined, 'en:trudge', 'seen', 1), box: 2, reviewedAt: 2 }
  const removed = withState(reviewed, 'en:trudge', undefined, 3)
  const reread = withState(removed, 'en:trudge', 'seen', 4)
  expect(merge(reviewed, reread)).toMatchObject({ state: 'seen', box: 0, born: 4 })
  expect(merge(reread, reviewed).reviewedAt).toBeUndefined()
})
