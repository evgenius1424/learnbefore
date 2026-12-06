import { describe, expect, test } from 'vite-plus/test'
import { chapterWordLimit, iosWordLimit, pickWords, type PickedWord } from '../src/picker/picker'
import { goldens, levels, lexicon, type GoldenPick } from './fixtures'

describe('picks the same words as the iOS LexiconPicker from the same tokens', () => {
  for (const golden of goldens) {
    for (const level of levels) {
      test(`${golden.name} ${level}`, () => {
        const text = { sentences: golden.sentences, tokens: golden.tokens }
        expect(pickWords(lexicon, text, level, { limit: iosWordLimit }).map(shape)).toEqual(golden.picks[level].limited)
        expect(pickWords(lexicon, text, level).map(shape)).toEqual(golden.picks[level].all)
        expect(pickWords(lexicon, text, level, { limit: chapterWordLimit, plainWords: true }).map(shape)).toEqual(golden.picks[level].book)
      })
    }
  }
})

function shape(word: PickedWord): GoldenPick {
  return {
    lemma: word.lemma,
    surface: word.surface,
    senses: word.sense ? [word.sense.gloss] : word.senses.map((sense) => sense.gloss),
    sentences: word.sentences.length,
  }
}
