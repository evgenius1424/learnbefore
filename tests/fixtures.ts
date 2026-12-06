import { readFileSync, readdirSync } from 'node:fs'
import initSqlJs from 'sql.js'
import { Lexicon } from '../src/picker/lexicon'
import type { Level, Token } from '../src/picker/picker'

export interface GoldenPick {
  lemma: string
  surface: string
  senses: string[]
  sentences: number
}

export interface Golden {
  name: string
  text: string
  sentences: string[]
  tokens: Token[]
  picks: Record<Level, { limited: GoldenPick[]; all: GoldenPick[]; book: GoldenPick[] }>
}

export const levels: Level[] = ['gettingBy', 'comfortable', 'almostFluent']

export const lexicon = new Lexicon(await initSqlJs(), {
  database: readFileSync('public/lexicon-en.sqlite'),
  stopWords: readFileSync('public/stopwords-en.txt', 'utf8'),
  pronunciations: readFileSync('public/pronunciations-en.txt', 'utf8'),
})

export const goldens: Golden[] = readdirSync('parity/golden')
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => {
    const name = file.replace('.json', '')
    return { name, text: readFileSync(`parity/excerpts/${name}.txt`, 'utf8'), ...JSON.parse(readFileSync(`parity/golden/${file}`, 'utf8')) }
  })
