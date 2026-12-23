import { expect, test } from 'vite-plus/test'
import { adjectiveForms, americanSpelling, baseForms, positiveForms, rareBaseForms, wordFamily } from '../src/picker/inflections'

test.each([
  ['lingered', 'linger'],
  ['lingering', 'linger'],
  ['lingers', 'linger'],
  ['tapestries', 'tapestry'],
  ['admired', 'admire'],
  ['running', 'run'],
  ['houses', 'house'],
])('offers the dictionary form of %s', (word, base) => {
  expect(baseForms(word)).toContain(base)
})

test.each([
  ['scrutinised', 'scrutinized'],
  ['realising', 'realizing'],
  ['analyse', 'analyze'],
  ['organisation', 'organization'],
])('spells %s the American way', (word, american) => {
  expect(americanSpelling(word)).toBe(american)
})

test.each([
  ['prudently', 'prudent'],
  ['happily', 'happy'],
  ['gently', 'gentle'],
  ['basically', 'basic'],
])('offers the adjective of %s', (adverb, adjective) => {
  expect(adjectiveForms(adverb)).toContain(adjective)
})

test('leaves words without a British ending alone', () => {
  expect(americanSpelling('rise')).toBeUndefined()
  expect(americanSpelling('scrutinize')).toBeUndefined()
})

test.each([
  ['swivelled', 'swivel'],
  ['wearying', 'weary'],
  ['haloed', 'halo'],
  ['tingeing', 'tinge'],
])('offers the dictionary form of the rare spelling %s', (word, base) => {
  expect(rareBaseForms(word)).toContain(base)
})

test.each([
  ['staunchest', 'staunch'],
  ['haughtier', 'haughty'],
  ['dimmer', 'dim'],
  ['sparser', 'sparse'],
])('offers the positive of %s', (word, positive) => {
  expect(positiveForms(word)).toContain(positive)
})

test('leaves short and vowelless stems alone', () => {
  expect(baseForms('seed')).toEqual([])
  expect(baseForms('string')).toEqual([])
})

test.each([
  ['reassuring', 'reassure'],
  ['reassuring', 'reassurance'],
  ['fiercely', 'fierce'],
  ['astonishingly', 'astonishment'],
  ['weariness', 'weary'],
  ['humiliation', 'humiliating'],
])('%s and %s are one family', (first, second) => {
  expect(shareFamily(first, second)).toBe(true)
})

test.each([
  ['mutter', 'mutt'],
  ['cadence', 'cad'],
  ['witness', 'wit'],
])('%s and %s are separate words', (first, second) => {
  expect(shareFamily(first, second)).toBe(false)
})

function shareFamily(first: string, second: string): boolean {
  const family = wordFamily(first)
  return [...wordFamily(second)].some((word) => family.has(word))
}
