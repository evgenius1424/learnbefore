import { otherSenses, withSenses, type WireChapter } from '../books/cards'
import type { Card, Chapter } from '../books/model'
import type { ChapterText } from '../books/importing'
import initSqlJs from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm.wasm?url'
import { Lexicon, type Language } from './lexicon'
import { chapterWordLimit, pickWords, type ComfortLevel, type SessionWord } from './picker'
import { tokenize } from './tokens'
import { withoutForeignSentences } from '../books/language'

export type PickRequest =
  | { id: number; chapters: ChapterText[]; language: Language; level: ComfortLevel; known: string[] }
  | { id: number; warm: true }
  | { id: number; fill: WireChapter[]; language: Language; level: ComfortLevel }

export type PickEvent = { id: number } & (
  | { type: 'chapter'; index: number; words: Card[] }
  | { type: 'filled'; chapters: Chapter[] }
  | { type: 'done' }
  | { type: 'error'; message: string }
)

const lexicons = new Map<Language, Promise<Lexicon>>()

self.onmessage = async ({ data }: MessageEvent<PickRequest>) => {
  const language = 'warm' in data ? 'en' : data.language
  try {
    const loaded = await lexicon(language)
    if ('warm' in data) {
      tokenize('Warm up.')
      return post({ id: data.id, type: 'done' })
    }
    if ('fill' in data) {
      post({ id: data.id, type: 'filled', chapters: withSenses(loaded, data.level, data.fill) })
      return post({ id: data.id, type: 'done' })
    }
    const excluding = new Set(data.known)
    data.chapters.forEach((chapter, index) => {
      const text = tokenize(withoutForeignSentences(chapter.text, language), language)
      const words = pickWords(loaded, text, data.level, { excluding, limit: chapterWordLimit, plainWords: true }).map((word) => card(word, language))
      words.forEach((word) => excluding.add(word.lemma))
      post({ id: data.id, type: 'chapter', index, words })
    })
    post({ id: data.id, type: 'done' })
  } catch (error) {
    lexicons.delete(language)
    post({ id: data.id, type: 'error', message: String(error) })
  }
}

function lexicon(language: Language): Promise<Lexicon> {
  const loading = lexicons.get(language) ?? openLexicon(language)
  lexicons.set(language, loading)
  return loading
}

async function openLexicon(language: Language): Promise<Lexicon> {
  const file = (name: string) => fetch(import.meta.env.BASE_URL + name)
  const [sql, database, stopWords, pronunciations, frequency] = await Promise.all([
    initSqlJs({ locateFile: () => wasm }),
    file(`lexicon-${language}.sqlite`).then((r) => r.arrayBuffer()),
    file(`stopwords-${language}.txt`).then((r) => r.text()),
    file(`pronunciations-${language}.txt`).then((r) => r.text()),
    language === 'de' || language === 'ru' ? file(`frequency-${language}.txt`).then((r) => r.text()) : undefined,
  ])
  return new Lexicon(sql, { language, database: new Uint8Array(database), stopWords, pronunciations, frequency })
}

function post(event: PickEvent) {
  self.postMessage(event)
}

function card(word: SessionWord, language: Language): Card {
  const [sense, ...others] = word.meanings
  return {
    lemma: word.lemma,
    language,
    surface: word.surface,
    ipa: word.ipa,
    ...(word.accent ? { accent: word.accent } : {}),
    ...(word.article ? { article: word.article } : {}),
    partOfSpeech: sense?.partOfSpeech ?? '',
    meaning: sense?.meaning ?? '',
    example: sense?.example ?? '',
    also: others.slice(0, otherSenses).map((other) => ({ partOfSpeech: other.partOfSpeech, meaning: other.meaning, example: other.example })),
  }
}
