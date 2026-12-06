import { expect, test } from 'vite-plus/test'
import { needsMeanings, toWire, withMeanings } from '../src/books/cards'
import { lexicon } from './fixtures'

test('a book goes over the wire as words only and comes back with meanings from the dictionary', () => {
  const chapters = [{ name: 'one', words: [{ lemma: 'trudge', surface: 'trudged', ipa: 'x', partOfSpeech: 'verb', meaning: 'walk slowly', example: '' }] }]
  const wire = toWire(chapters)

  expect(wire).toEqual([{ name: 'one', words: [{ lemma: 'trudge', surface: 'trudged', partOfSpeech: 'verb' }] }])
  expect(needsMeanings(wire)).toBe(true)
  const [card] = withMeanings(lexicon, 'comfortable', wire)[0].words
  const entry = lexicon.entry('trudge')!
  expect(card).toMatchObject({ lemma: 'trudge', surface: 'trudged', ipa: entry.ipa, partOfSpeech: 'verb' })
  expect(card.meaning).toBe(entry.senses.find((sense) => sense.partOfSpeech === 'verb')!.meaning)
})

test('full cards from older apps are kept as they are and unknown words are dropped', () => {
  const full = { lemma: 'trudge', surface: 'trudged', ipa: '', partOfSpeech: 'verb', meaning: 'walk slowly', example: '' }
  const chapters = [{ name: 'one', words: [full, { lemma: 'zzqx', surface: 'zzqx', partOfSpeech: 'noun' }] }]

  expect(needsMeanings([{ name: 'one', words: [full] }])).toBe(false)
  expect(withMeanings(lexicon, 'comfortable', chapters)[0].words).toEqual([full])
})
