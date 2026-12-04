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

export interface BookInfo {
  id: string
  title: string
  level: Level
  added: number
}

export interface Book extends BookInfo {
  chapters: Chapter[]
}

export type WordState = 'seen' | 'known'
