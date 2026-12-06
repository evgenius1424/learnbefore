import { expect, test } from 'vite-plus/test'
import { pickWords, type Level } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { lexicon } from './fixtures'

const lemmas = (text: string, level: Level) => pickWords(lexicon, tokenize(text), level).map((word) => word.lemma)

test('mid-level readers get no familiar words', () => {
  const text = 'The heir felt some discomfort at the considered reply and began to squint.'
  expect(lemmas(text, 'comfortable')).toEqual(['squint'])
  expect(lemmas(text, 'gettingBy')).toContain('heir')
})
