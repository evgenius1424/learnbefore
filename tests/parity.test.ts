import { describe, expect, test } from 'vite-plus/test'
import { chapterWordLimit, iosWordLimit, pickWords, type SessionWord } from '../src/picker/picker'
import type { Lexicon } from '../src/picker/lexicon'
import { levels, type Golden, type GoldenPick } from './fixtures'
import { germanGoldens, germanLexicon } from './fixtures-german'
import { goldens, lexicon } from './fixtures-english'
import { russianGoldens, russianLexicon } from './fixtures-russian'

describe('picks the same English words as the iOS LexiconPicker from the same tokens', () => matchesIos(goldens, lexicon))
describe('picks the same German words as the iOS LexiconPicker from the same tokens', () => matchesIos(germanGoldens, germanLexicon))
describe('picks the same Russian words as the iOS LexiconPicker from the same tokens', () => matchesIos(russianGoldens, russianLexicon))

function matchesIos(all: Golden[], lexicon: Lexicon) {
  for (const golden of all) {
    for (const level of levels) {
      test(`${golden.name} ${level}`, () => {
        const text = { sentences: golden.sentences, tokens: golden.tokens }
        expect(pickWords(lexicon, text, level, { limit: iosWordLimit }).map(shape)).toEqual(golden.picks[level].limited)
        expect(pickWords(lexicon, text, level).map(shape)).toEqual(golden.picks[level].all)
        expect(pickWords(lexicon, text, level, { limit: chapterWordLimit, plainWords: true }).map(shape)).toEqual(golden.picks[level].book)
      })
    }
  }
}

function shape(word: SessionWord): GoldenPick {
  const senses = word.sense ? [word.sense] : word.senses
  return {
    lemma: word.lemma,
    surface: word.surface,
    senses: senses.map((sense) => sense.gloss),
    sentences: word.sentences.length,
    ...(word.article && senses.length ? { article: word.article } : {}),
  }
}
