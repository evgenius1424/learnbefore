import type { Language } from '../picker/lexicon'
import type { ComfortLevel } from '../picker/picker'

export interface CardSense {
  partOfSpeech: string
  meaning: string
  example: string
}

export interface Card extends CardSense {
  lemma: string
  language?: Language
  surface: string
  ipa: string
  accent?: string
  article?: string
  also?: CardSense[]
}

export interface Chapter {
  name: string
  words: Card[]
  unknown?: { lemma: string; surface: string; partOfSpeech: string }[]
}

export interface BookInfo {
  id: string
  title: string
  language?: Language
  level: ComfortLevel
  added: number
  updatedAt?: number
  deleted?: true
}

export interface Book extends BookInfo {
  chapters: Chapter[]
}
