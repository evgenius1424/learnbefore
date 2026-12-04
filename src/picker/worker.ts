import type { Card } from '../books/model'
import type { ChapterText } from '../books/importing'
import initSqlJs from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import { Lexicon } from './lexicon'
import { pickWords, withLikeliestSense, type Level, type PickedWord } from './picker'
import { tokenize } from './tokens'

export interface PickRequest {
  chapters: ChapterText[]
  level: Level
  known: string[]
}

export type PickEvent = { type: 'chapter'; index: number; words: Card[] } | { type: 'done' } | { type: 'error'; message: string }

let lexicon: Promise<Lexicon> | undefined

self.onmessage = async ({ data }: MessageEvent<PickRequest>) => {
  try {
    lexicon ??= openLexicon()
    const loaded = await lexicon
    const excluding = new Set(data.known)
    data.chapters.forEach((chapter, index) => {
      const words = pickWords(loaded, tokenize(chapter.text), data.level, { excluding }).map(card)
      words.forEach((word) => excluding.add(word.lemma))
      post({ type: 'chapter', index, words })
    })
    post({ type: 'done' })
  } catch (error) {
    post({ type: 'error', message: String(error) })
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
  const sense = withLikeliestSense(word).sense
  return {
    lemma: word.lemma,
    surface: word.surface,
    ipa: word.ipa,
    partOfSpeech: sense?.partOfSpeech ?? '',
    meaning: sense?.meaning ?? '',
    example: sense?.example ?? '',
  }
}
