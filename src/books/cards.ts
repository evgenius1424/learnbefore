import type { Language, Lexicon, Sense } from '../picker/lexicon'
import { minimumCEFR, type ComfortLevel } from '../picker/picker'
import type { Card, Chapter, CardSense } from './model'

export const sessionSize = 20
export const otherSenses = 2

export interface WireCard {
  lemma: string
  surface: string
  partOfSpeech: string
}

export interface WireChapter {
  name: string
  words: (WireCard | Card)[]
}

export function toWire(chapters: Chapter[]): WireChapter[] {
  return chapters.map(({ name, words, unknown = [] }) => ({
    name,
    words: [...words, ...unknown].map(({ lemma, surface, partOfSpeech }) => ({ lemma, surface, partOfSpeech })),
  }))
}

export function nextSession(open: Card[], isSeen: (lemma: string) => boolean): Card[] {
  return [...open.filter((card) => !isSeen(card.lemma)), ...open.filter((card) => isSeen(card.lemma))].slice(0, sessionSize)
}

export function needsSenses(chapters: WireChapter[]): boolean {
  return chapters.some((chapter) => chapter.words.some((word) => !isCard(word)))
}

export function bookLanguage(book: { language?: Language }): Language {
  return book.language ?? 'en'
}

export function withSenses(lexicon: Lexicon, level: ComfortLevel, chapters: WireChapter[]): Chapter[] {
  return chapters.map(({ name, words }) => {
    const cards: Card[] = []
    const unknown: WireCard[] = []
    for (const word of words) {
      const card = isCard(word) ? word : cardFor(lexicon, level, word)
      if (card) cards.push(card)
      else unknown.push(word)
    }
    return unknown.length ? { name, words: cards, unknown } : { name, words: cards }
  })
}

function isCard(word: WireCard | Card): word is Card {
  return typeof (word as Card).meaning === 'string'
}

function cardFor(lexicon: Lexicon, level: ComfortLevel, word: WireCard): Card | undefined {
  const entry = lexicon.entry(word.lemma)
  if (!entry?.senses.length) return undefined
  const matching = entry.senses.filter((sense) => sense.partOfSpeech === word.partOfSpeech)
  const candidates = matching.length ? matching : entry.senses
  const others = entry.senses.filter((sense) => !candidates.includes(sense) && sense.cefr >= minimumCEFR[level])
  const [first, ...rest] = [...candidates, ...others]
  return {
    lemma: word.lemma,
    language: lexicon.language,
    surface: word.surface,
    ipa: entry.ipa,
    ...(entry.accent ? { accent: entry.accent } : {}),
    ...(entry.article ? { article: entry.article } : {}),
    ...cardSense(first),
    also: rest.slice(0, otherSenses).map(cardSense),
  }
}

function cardSense(sense: Sense): CardSense {
  return { partOfSpeech: sense.partOfSpeech, meaning: sense.meaning, example: sense.example }
}
