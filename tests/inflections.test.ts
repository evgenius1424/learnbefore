import { expect, test } from 'vite-plus/test'
import { adjectiveForms, americanSpelling, baseForms } from '../src/picker/inflections'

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

test('leaves short and vowelless stems alone', () => {
  expect(baseForms('seed')).toEqual([])
  expect(baseForms('string')).toEqual([])
})
