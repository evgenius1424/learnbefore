import { expect, test } from 'vite-plus/test'
import { pickWords, type ComfortLevel } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { lexicon } from './fixtures-english'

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

test('a hidden phrasal verb leaves its verb a card', () => {
  expect(lemmas('A rat was gnawing at the wood. He barged in without knocking.', 'comfortable')).toEqual(['gnaw', 'barge'])
})

test('one text offers one word per family', () => {
  const text = 'He tried to reassure her with a reassuring smile. Her fierce eyes looked fiercely at him, bewildered with bewilderment.'
  const picked = lemmas(text, 'comfortable')
  for (const stem of ['reassur', 'fierce', 'bewilder']) expect(picked.filter((lemma) => lemma.startsWith(stem))).toHaveLength(1)
})

test('mid-level readers get the words a reader missed in December', () => {
  const text =
    'He perched on the bed. The condemned man read his jottings by pinpricks of light. The old man tottered in. They grew chummy. It was a brutal winter.'
  expect(lemmas(text, 'comfortable')).toEqual(['perch', 'condemned', 'jottings', 'pinprick', 'totter', 'chummy'])
})
