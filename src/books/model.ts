import type { Level } from '../picker/picker'

export interface Card {
  lemma: string
  surface: string
  ipa: string
  partOfSpeech: string
  meaning: string
  example: string
}

export interface Chapter {
  name: string
  words: Card[]
}

export interface Book {
  id: string
  title: string
  level: Level
  chapters: Chapter[]
}

export type WordState = 'seen' | 'known'
