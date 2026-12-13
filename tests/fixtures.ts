import { existsSync, readFileSync, readdirSync } from 'node:fs'
import initSqlJs from 'sql.js'
import { Lexicon, type Language } from '../src/picker/lexicon'
import type { ComfortLevel, Token } from '../src/picker/picker'

export interface GoldenPick {
  lemma: string
  surface: string
  senses: string[]
  sentences: number
  article?: string
}

export interface Golden {
  name: string
  text: string
  sentences: string[]
  tokens: Token[]
  picks: Record<ComfortLevel, { limited: GoldenPick[]; all: GoldenPick[]; book: GoldenPick[] }>
}

export const levels: ComfortLevel[] = ['gettingBy', 'comfortable', 'almostFluent']

const sql = await initSqlJs()

export const lexicon = openLexicon('en')
export const germanLexicon = openLexicon('de')
export const russianLexicon = openLexicon('ru')
export const goldens = readGoldens('en')
export const germanGoldens = readGoldens('de')
export const russianGoldens = readGoldens('ru')

function openLexicon(language: Language): Lexicon {
  return new Lexicon(sql, {
    language,
    database: readFileSync(`public/lexicon-${language}.sqlite`),
    stopWords: readFileSync(`public/stopwords-${language}.txt`, 'utf8'),
    pronunciations: readFileSync(`public/pronunciations-${language}.txt`, 'utf8'),
    frequency: language === 'de' || language === 'ru' ? readFileSync(`public/frequency-${language}.txt`, 'utf8') : undefined,
  })
}

function readGoldens(language: Language): Golden[] {
  const folder = `parity/${language}`
  if (!existsSync(`${folder}/golden`)) return []
  return readdirSync(`${folder}/golden`)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => {
      const name = file.replace('.json', '')
      return { name, text: readFileSync(`${folder}/excerpts/${name}.txt`, 'utf8'), ...JSON.parse(readFileSync(`${folder}/golden/${file}`, 'utf8')) }
    })
}
