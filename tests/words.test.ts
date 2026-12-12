import { expect, test } from 'vite-plus/test'
import { merge, statesByKey, withState } from '../src/words/record'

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
