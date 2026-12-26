import { expect, test } from 'vite-plus/test'
import { needsSenses, toWire, withSenses } from '../src/books/cards'
import { pickWords } from '../src/picker/picker'
import { goldens, lexicon } from './fixtures-english'

test('a book goes over the wire as words only and comes back with meanings from the dictionary', () => {
  const chapters = [{ name: 'one', words: [{ lemma: 'trudge', surface: 'trudged', ipa: 'x', partOfSpeech: 'verb', meaning: 'walk slowly', example: '' }] }]
  const wire = toWire(chapters)

  expect(wire).toEqual([{ name: 'one', words: [{ lemma: 'trudge', surface: 'trudged', partOfSpeech: 'verb' }] }])
  expect(needsSenses(wire)).toBe(true)
  const [card] = withSenses(lexicon, 'comfortable', wire)[0].words
  const entry = lexicon.entry('trudge')!
  expect(card).toMatchObject({ lemma: 'trudge', surface: 'trudged', ipa: entry.ipa, partOfSpeech: 'verb' })
  expect(card.meaning).toBe(entry.senses.find((sense) => sense.partOfSpeech === 'verb')!.meaning)
})

test('full cards from older apps are kept as they are and words missing from the dictionary stay in the book', () => {
  const full = { lemma: 'trudge', surface: 'trudged', ipa: '', partOfSpeech: 'verb', meaning: 'walk slowly', example: '' }
  const missing = { lemma: 'zzqx', surface: 'zzqx', partOfSpeech: 'noun' }
  const chapters = [{ name: 'one', words: [full, missing] }]

  expect(needsSenses([{ name: 'one', words: [full] }])).toBe(false)
  const [chapter] = withSenses(lexicon, 'comfortable', chapters)
  expect(chapter.words).toEqual([full])
  expect(toWire([chapter])[0].words).toEqual([{ lemma: 'trudge', surface: 'trudged', partOfSpeech: 'verb' }, missing])
})

test('books keep every word worth a card but rank plain single words first when a chapter has too many', () => {
  let phrases = 0
  let plainPhrases = 0
  for (const golden of goldens) {
    const text = { sentences: golden.sentences, tokens: golden.tokens }
    expect(pickWords(lexicon, text, 'comfortable', { plainWords: true }).length).toBe(pickWords(lexicon, text, 'comfortable').length)
    phrases += pickWords(lexicon, text, 'comfortable', { limit: 5, phrases: true }).filter((word) => word.lemma.includes(' ')).length
    plainPhrases += pickWords(lexicon, text, 'comfortable', { limit: 5, plainWords: true, phrases: true }).filter((word) => word.lemma.includes(' ')).length
  }
  expect(plainPhrases).toBeLessThan(phrases)
})
