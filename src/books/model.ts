import type { Language } from '../picker/lexicon'
import type { Level } from '../picker/picker'

export interface Meaning {
  partOfSpeech: string
  meaning: string
  example: string
}

export interface Card extends Meaning {
  lemma: string
  language?: Language
  surface: string
  ipa: string
  article?: string
  also?: Meaning[]
}

export interface Chapter {
  name: string
  words: Card[]
}

export interface BookInfo {
  id: string
  title: string
  language?: Language
  level: Level
  added: number
  updatedAt?: number
  deleted?: true
}

export interface Book extends BookInfo {
  chapters: Chapter[]
}
