import type { SqlJsStatic } from 'sql.js'
import { normalizeSpelling } from './spelling'

export type Role = 'expressive' | 'essential' | 'technical' | 'everyday'
export type Language = 'en' | 'de' | 'ru'

export interface Sense {
  partOfSpeech: string
  cefr: number
  value: number
  gloss: string
  meaning: string
  example: string
  role: Role
  core: string[]
  adds: string[]
}

export interface Entry {
  id: number
  lemma: string
  isPhrase: boolean
  rank: number | null
  flags: number
  ipa: string
  accent?: string
  article?: string
  senses: Sense[]
}

export interface PhrasePattern {
  words: string[]
  isSeparable: boolean
  entryId: number
}

export interface LexiconFiles {
  language: Language
  database: Uint8Array
  stopWords: string
  pronunciations: string
  frequency?: string
}

export const internationalFlag = 1 << 10

export class Lexicon {
  readonly language: Language
  readonly version: string
  private readonly byId = new Map<number, Entry>()
  private readonly byLemma = new Map<string, Entry>()
  private readonly byForm = new Map<string, Entry[]>()
  private readonly phrasesByFirstWord = new Map<string, PhrasePattern[]>()
  private readonly skips: Set<string>
  private readonly stopWords: Set<string>
  private readonly frequentWords: Set<string>

  constructor(sql: SqlJsStatic, files: LexiconFiles) {
    this.language = files.language
    const db = new sql.Database(files.database)
    const ipa = pronunciations(files.pronunciations, this.language)
    const rows = (query: string) => db.exec(query)[0]?.values ?? []
    this.version = String(rows("SELECT value FROM meta WHERE key = 'version'")[0]?.[0] ?? 'unknown')
    const separable = new Map<number, boolean>()
    for (const [id, lemma, phrase, isSeparable, rank, flags, gender, accent] of rows(
      this.language === 'ru'
        ? 'SELECT id, lemma, phrase, separable, rank, flags, gender, accent FROM entries ORDER BY id'
        : "SELECT id, lemma, phrase, separable, rank, flags, gender, '' FROM entries ORDER BY id",
    )) {
      const entry: Entry = {
        id: Number(id),
        lemma: String(lemma),
        isPhrase: phrase !== 0,
        rank: rank === null ? null : Number(rank),
        flags: Number(flags),
        ipa:
          ipa.get(lexiconKey(String(lemma).toLowerCase(), this.language)) ??
          ipa.get(lexiconKey(String(lemma).toLowerCase().replaceAll('’', "'"), this.language)) ??
          '',
        article: articles[String(gender)],
        accent: String(accent || '') || undefined,
        senses: [],
      }
      this.byId.set(entry.id, entry)
      this.byLemma.set(lexiconKey(entry.lemma, this.language), entry)
      separable.set(entry.id, isSeparable !== 0)
    }
    for (const [id, pos, cefr, value, gloss, meaning, example, role, core, adds] of rows(
      'SELECT entry_id, pos, cefr, value, gloss, definition, example, role, core, adds FROM senses ORDER BY entry_id, position',
    )) {
      this.byId.get(Number(id))?.senses.push({
        partOfSpeech: String(pos),
        cefr: Number(cefr),
        value: Number(value),
        gloss: String(gloss),
        meaning: String(meaning),
        example: String(example),
        role: roleOf(String(role)),
        core: list(String(core)),
        adds: list(String(adds)),
      })
    }
    const formsByEntry = new Map<number, string[]>()
    for (const [form, id] of rows('SELECT form, entry_id FROM forms ORDER BY form, entry_id')) {
      const entry = this.byId.get(Number(id))
      if (!entry) continue
      formsByEntry.set(entry.id, [...(formsByEntry.get(entry.id) ?? []), String(form)])
      const key = lexiconKey(String(form), this.language)
      const list = this.byForm.get(key)
      if (list) list.push(entry)
      else this.byForm.set(key, [entry])
    }
    this.skips = new Set(rows('SELECT word FROM skips').map(([word]) => lexiconKey(String(word), this.language)))
    this.stopWords = new Set(lines(files.stopWords).map((word) => lexiconKey(word, this.language)))
    this.frequentWords = new Set(lines(files.frequency ?? '').map((word) => lexiconKey(word, this.language)))
    db.close()
    for (const entry of this.byId.values()) {
      if (!entry.isPhrase) continue
      const variants = new Set([entry.lemma, ...(formsByEntry.get(entry.id) ?? [])])
      for (const variant of variants) {
        const words = lexiconKey(variant, this.language).split(' ').filter(Boolean)
        if (words.length < 2) continue
        const patterns = this.phrasesByFirstWord.get(words[0]) ?? []
        patterns.push({ words, isSeparable: separable.get(entry.id)!, entryId: entry.id })
        this.phrasesByFirstWord.set(words[0], patterns)
      }
    }
  }

  entry(word: string): Entry | undefined {
    const key = lexiconKey(word, this.language)
    return this.byLemma.get(key) ?? this.byForm.get(key)?.[0]
  }

  entries(form: string): Entry[] {
    return this.byForm.get(lexiconKey(form, this.language)) ?? []
  }

  entryById(id: number): Entry | undefined {
    return this.byId.get(id)
  }

  isSkipped(word: string): boolean {
    return this.skips.has(lexiconKey(word, this.language))
  }

  isStopWord(word: string): boolean {
    return this.stopWords.has(lexiconKey(word, this.language))
  }

  isFrequent(word: string): boolean {
    return this.frequentWords.has(lexiconKey(word, this.language))
  }

  phrases(firstWord: string): PhrasePattern[] {
    return this.phrasesByFirstWord.get(lexiconKey(firstWord, this.language)) ?? []
  }
}

const articles: Record<string, string | undefined> = { m: 'der', f: 'die', n: 'das' }

function roleOf(role: string): Role {
  return role === 'expressive' || role === 'essential' || role === 'technical' ? role : 'everyday'
}

function list(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function pronunciations(text: string, language: Language): Map<string, string> {
  const result = new Map<string, string>()
  for (const line of text.split('\n')) {
    const [word, variants] = line.split('\t')
    const first = variants?.split(',')[0].replace(/^[/ ]+|[/ ]+$/g, '')
    const key = word && lexiconKey(word.trim().toLowerCase(), language)
    if (key && first && !result.has(key)) result.set(key, first)
  }
  return result
}

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter(Boolean)
}

function lexiconKey(word: string, language: Language): string {
  return language === 'ru' ? normalizeSpelling(word, language) : word
}
