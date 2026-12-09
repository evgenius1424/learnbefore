import { expect, test } from 'vite-plus/test'
import { pickWords, type ComfortLevel } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { lexicon } from './fixtures'

const lemmas = (text: string, level: ComfortLevel) => pickWords(lexicon, tokenize(text), level).map((word) => word.lemma)

test('mid-level readers get no familiar words', () => {
  const text = 'The heir felt some discomfort at the considered reply and began to squint.'
  expect(lemmas(text, 'comfortable')).toEqual(['squint'])
  expect(lemmas(text, 'gettingBy')).toContain('heir')
})

test('phrases and phrasal verbs never get a card', () => {
  const text = 'He barged in without knocking. Her life was at stake.'
  expect(lemmas(text, 'comfortable').filter((lemma) => lemma.includes(' '))).toEqual([])
  expect(pickWords(lexicon, tokenize(text), 'comfortable', { phrases: true }).map((word) => word.lemma)).toContain('barge in')
})
