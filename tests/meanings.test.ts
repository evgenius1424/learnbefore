import { expect, test } from 'vite-plus/test'
import { readable } from '../src/app/parts'
import { pickWords } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { lexicon } from './fixtures-english'

test.each([
  ['Add 1 heaped teaspoon of baking powder.', 'heap', ['untidy pile', 'give in large amounts']],
  ['Bring it to a simmer, then let it simmer gently.', 'simmer', ['cook gently', 'remain quietly intense']],
  ['The critics heaped praise on her first novel.', 'heap', ['give in large amounts']],
])('leads with the plainest meaning that fits: %s', (sentence, lemma, glosses) => {
  const word = pickWords(lexicon, tokenize(sentence), 'comfortable').find((w) => w.lemma === lemma)
  expect(word?.meanings.map((m) => m.gloss).slice(0, glosses.length)).toEqual(glosses)
})

test('reads a participle before a noun as an adjective', () => {
  expect(tokenize('Stir in a heaped tablespoon of cocoa.').tokens.find((t) => t.surface === 'heaped')?.pos).toBe('adjective')
  expect(tokenize('She heaped the plates high.').tokens.find((t) => t.surface === 'heaped')?.pos).toBe('verb')
})

test.each([
  ['ˈhip', 'ˈhiːp'],
  ['ˈfud', 'ˈfuːd'],
  ['ˈbɝd', 'ˈbɜːrd'],
  ['ˈbətɝ', 'ˈbʌtər'],
  ['ˈhæpi', 'ˈhæpi'],
  ['ˈkɑɹ', 'ˈkɑːr'],
  ['ˈθɔt', 'ˈθɔːt'],
  ['ˈbɔɪ', 'ˈbɔɪ'],
  ['əˈbaʊt', 'əˈbaʊt'],
  ['ˈɫɪŋɡɝɪŋ', 'ˈlɪŋgərɪŋ'],
])('shows %s as a learner dictionary would: %s', (ipa, shown) => {
  expect(readable(ipa)).toBe(shown)
})
