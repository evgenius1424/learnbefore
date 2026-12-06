import { otherMeanings, withMeanings, type WireChapter } from '../books/cards'
import type { Card, Chapter } from '../books/model'
import type { ChapterText } from '../books/importing'
import initSqlJs from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import { Lexicon } from './lexicon'
import { chapterWordLimit, pickWords, type Level, type PickedWord } from './picker'
import { tokenize } from './tokens'

export type PickRequest =
  | { id: number; chapters: ChapterText[]; level: Level; known: string[] }
  | { id: number; warm: true }
  | { id: number; fill: WireChapter[]; level: Level }

export type PickEvent = { id: number } & (
  | { type: 'chapter'; index: number; words: Card[] }
  | { type: 'filled'; chapters: Chapter[] }
  | { type: 'done' }
  | { type: 'error'; message: string }
)

let lexicon: Promise<Lexicon> | undefined

self.onmessage = async ({ data }: MessageEvent<PickRequest>) => {
  try {
    lexicon ??= openLexicon()
    const loaded = await lexicon
    if ('warm' in data) {
      tokenize('Warm up.')
      return post({ id: data.id, type: 'done' })
    }
    if ('fill' in data) {
      post({ id: data.id, type: 'filled', chapters: withMeanings(loaded, data.level, data.fill) })
      return post({ id: data.id, type: 'done' })
    }
    const excluding = new Set(data.known)
    data.chapters.forEach((chapter, index) => {
      const words = pickWords(loaded, tokenize(chapter.text), data.level, { excluding, limit: chapterWordLimit, plainWords: true }).map(card)
      words.forEach((word) => excluding.add(word.lemma))
      post({ id: data.id, type: 'chapter', index, words })
    })
    post({ id: data.id, type: 'done' })
  } catch (error) {
    lexicon = undefined
    post({ id: data.id, type: 'error', message: String(error) })
  }
}

async function openLexicon(): Promise<Lexicon> {
  const file = (name: string) => fetch(import.meta.env.BASE_URL + name)
  const [sql, database, stopWords, pronunciations] = await Promise.all([
    initSqlJs({ locateFile: () => wasm }),
    file('lexicon-en.sqlite').then((r) => r.arrayBuffer()),
    file('stopwords-en.txt').then((r) => r.text()),
    file('pronunciations-en.txt').then((r) => r.text()),
  ])
  return new Lexicon(sql, { database: new Uint8Array(database), stopWords, pronunciations })
}

function post(event: PickEvent) {
  self.postMessage(event)
}

function card(word: PickedWord): Card {
  const [sense, ...others] = word.meanings
  return {
    lemma: word.lemma,
    surface: word.surface,
    ipa: word.ipa,
    partOfSpeech: sense?.partOfSpeech ?? '',
    meaning: sense?.meaning ?? '',
    example: sense?.example ?? '',
    also: others.slice(0, otherMeanings).map((other) => ({ partOfSpeech: other.partOfSpeech, meaning: other.meaning, example: other.example })),
  }
}
