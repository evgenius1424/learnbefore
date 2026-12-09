import { adjectiveForms, americanSpelling, baseForms, length } from './inflections'
import { internationalFlag, type Entry, type Lexicon, type PhrasePattern, type Sense } from './lexicon'

export type Level = 'gettingBy' | 'comfortable' | 'almostFluent'

export interface Token {
  surface: string
  lemma?: string | null
  pos?: string | null
  tag?: string | null
  name: boolean
  endsClause?: boolean
  sentence: number
}

export interface Text {
  sentences: string[]
  tokens: Token[]
}

export interface WordSense {
  partOfSpeech: string
  gloss: string
  meaning: string
  example: string
  core?: string
}

export interface PickedWord {
  lemma: string
  surface: string
  ipa: string
  article?: string
  position: number
  sense?: WordSense
  senses: WordSense[]
  meanings: WordSense[]
  sentences: string[]
}

export const iosWordLimit = 15
export const chapterWordLimit = 50
export const minimumValue = 2
export const phraseGap = 3
export const sentencesPerWord = 3

export function pickWords(
  lexicon: Lexicon,
  text: Text,
  level: Level,
  options: { excluding?: Set<string>; limit?: number; plainWords?: boolean; phrases?: boolean } = {},
): PickedWord[] {
  return new Picker(lexicon, level, options.plainWords ?? false, options.phrases ?? false).pick(text, options.excluding ?? new Set(), options.limit ?? Infinity)
}

const nounPhraseTags = new Set(['Noun', 'Pronoun', 'Determiner', 'Adjective', 'Number'])
const verbs = ['verb', 'phrasal verb']
const inflectionEndings: { suffix: string; partsOfSpeech: string[] }[] = [
  { suffix: 'ing', partsOfSpeech: verbs },
  { suffix: 'ed', partsOfSpeech: verbs },
  { suffix: 's', partsOfSpeech: [...verbs, 'noun'] },
]

export const minimumCEFR: Record<Level, number> = { gettingBy: 3, comfortable: 4, almostFluent: 5 }
const expressiveBonus: Record<Level, number> = { gettingBy: 3, comfortable: 6, almostFluent: 6 }
const modifierBonus = 2
const flagPenalty = 8
const anchorDiscount = 0.5
const stopThreshold = 30
const expressiveStopThreshold = 26
const commonRank = 10_000
const everydayRank: Record<Level, number> = { gettingBy: 0, comfortable: 3_000, almostFluent: 5_000 }
const germanEverydayRank: Record<Level, number> = { gettingBy: 1_500, comfortable: 3_000, almostFluent: 5_000 }
const coordinators = new Set(['und', 'oder', 'aber', 'sondern', 'denn'])
const plainRank: Record<Level, number> = { gettingBy: 0, comfortable: commonRank, almostFluent: commonRank }
const familiarRank: Record<Level, number> = { gettingBy: 0, comfortable: 20_000, almostFluent: 20_000 }
const phrasePenalty = 8
const extraMeaningPenalty = 2
const maximumMeaningPenalty = 8

interface Found {
  entry: Entry
  surface: string
  position: number
  sentences: string[]
  occurrences: number
  partsOfSpeech: Set<string>
  contextualSense?: number
}

interface Scored {
  found: Found
  score: number
  preference: number
  isDiscounted: boolean
}

class Picker {
  private readonly minimum: number
  private readonly capitalizesNouns: boolean

  constructor(
    private readonly lexicon: Lexicon,
    private readonly level: Level,
    private readonly plainWords = false,
    private readonly phrases = false,
  ) {
    this.minimum = minimumCEFR[level]
    this.capitalizesNouns = lexicon.language === 'de'
  }

  pick({ sentences, tokens }: Text, excluding: Set<string>, limit: number): PickedWord[] {
    const lowered = tokens.map((token) => normalized(token.surface))
    const lowercaseWords = new Set(lowered.filter((_, i) => !isCapitalized(tokens[i].surface)))
    const found = new Map<string, Found>()
    const inPhrase = new Set<number>()
    tokens.forEach((token, position) => {
      for (const { entry, positions } of this.phraseMatches(position, lowered, tokens)) {
        const claimsWords = this.isWorthACard(entry) && (!this.capitalizesNouns || (this.phrases && !excluding.has(entry.lemma)))
        if (claimsWords && positions.some((p) => inPhrase.has(p))) continue
        const surface = tokens
          .slice(position, positions.at(-1)! + 1)
          .map((t) => t.surface)
          .join(' ')
        this.record(entry, sentences[token.sentence], surface, undefined, position, found)
        if (claimsWords) positions.forEach((p) => inPhrase.add(p))
      }
      if (inPhrase.has(position)) return
      const word = lowered[position]
      const opensSentence = position === 0 || tokens[position - 1].sentence !== token.sentence
      const capitalized = isCapitalized(token.surface)
      const tag = this.capitalizesNouns && capitalized && !opensSentence ? 'noun' : partOfSpeech(token.pos)
      const verb = this.capitalizesNouns && !token.name && (tag === undefined || tag === 'verb') ? this.separableVerb(position, lowered, tokens) : undefined
      if (verb) {
        this.record(verb.entry, sentences[token.sentence], token.surface, 'verb', position, found)
        inPhrase.add(verb.particle)
        return
      }
      if (token.name && !lowercaseWords.has(word)) return
      if (!this.capitalizesNouns && capitalized && !opensSentence && !lowercaseWords.has(word)) return
      if (!isWord(word) || this.lexicon.isStopWord(word)) return
      const entry = this.capitalizesNouns
        ? this.entryKeepingCase(
            word,
            token.lemma ?? undefined,
            tag,
            opensSentence && capitalized ? undefined : capitalized,
            !opensSentence && lowered[position - 1] === 'zu' && !tokens[position - 1].endsClause,
          )
        : this.entryFor(word, token.lemma ?? undefined, tag)
      if (entry) {
        const sense = this.capitalizesNouns ? this.germanSense(entry, position, lowered, tokens) : undefined
        this.record(entry, sentences[token.sentence], token.surface, tag, position, found, sense)
      }
    })
    const scored: Scored[] = []
    for (const candidate of found.values()) {
      if (excluding.has(candidate.entry.lemma) || (candidate.entry.isPhrase && !this.phrases)) continue
      const score = this.scoreFound(candidate)
      if (score !== undefined) scored.push({ found: candidate, score, preference: -this.plainPenalty(candidate.entry), isDiscounted: false })
    }
    return this.selected(scored, limit)
      .sort((a, b) => a.found.position - b.found.position)
      .map((candidate) => this.pickedWord(candidate.found))
  }

  score(entry: Entry, occurrences = 1, partOfSpeech?: string): number | undefined {
    return this.scoreSenses(entry, occurrences, candidateSenses(entry, partOfSpeech))
  }

  private scoreSenses(entry: Entry, occurrences: number, senses: number[]): number | undefined {
    if (this.isBasic(entry) || this.hasKnownSense(entry, senses)) return undefined
    let best: number | undefined
    for (const index of senses) {
      const score = this.senseScore(entry.senses[index], entry)
      if (score !== undefined && (best === undefined || score > best)) best = score
    }
    if (best === undefined) return undefined
    return best + 2 * Math.log(occurrences) + (entry.isPhrase ? 1 : 0)
  }

  private entryFor(word: string, tagged: string | undefined, partOfSpeech: string | undefined): Entry | undefined {
    const entry = this.lookedUpEntry(word, tagged, partOfSpeech)
    return entry && canInflect(entry, americanSpelling(word) ?? word) ? entry : undefined
  }

  private entryKeepingCase(
    word: string,
    tagged: string | undefined,
    partOfSpeech: string | undefined,
    capitalized: boolean | undefined,
    infinitive: boolean,
  ): Entry | undefined {
    const forms = this.lexicon.entries(word)
    const matchesCase = (entry: Entry) => capitalized === undefined || isCapitalized(entry.lemma) === capitalized
    const cased = forms.filter(matchesCase)
    const taggedLemma = tagged === undefined ? undefined : normalized(tagged)
    if (!forms.length) {
      if (this.lexicon.isSkipped(word)) return undefined
      // A tagger lemma must identify an exact lexeme, not a second alias.
      if (taggedLemma !== undefined && taggedLemma !== word) {
        const exact = this.lexicon.entries(taggedLemma).filter((entry) => matchesCase(entry) && normalized(entry.lemma) === taggedLemma)
        if (exact.length === 1) return exact[0]
      }
      return capitalized === true ? this.compoundHead(word) : undefined
    }
    if (!cased.length) return undefined
    const exact = cased.filter((entry) => normalized(entry.lemma) === word)
    if (exact.length === 1) {
      const direct = exact[0]
      const parts = new Set(direct.senses.map((sense) => sense.partOfSpeech))
      const competitors = cased.filter((entry) => entry.id !== direct.id && entry.senses.some((sense) => parts.has(sense.partOfSpeech)))
      if (!competitors.length || (infinitive && parts.has('verb'))) return direct
    }
    const matching = partOfSpeech === undefined
      ? cased
      : cased.filter((entry) => entry.senses.some((sense) =>
          sense.partOfSpeech === partOfSpeech ||
          (['adjective', 'adverb'].includes(partOfSpeech) && ['adjective', 'adverb'].includes(sense.partOfSpeech)),
        ))
    const plausible = matching.length ? matching : cased
    if (taggedLemma !== undefined && (taggedLemma !== word || exact.length)) {
      const taggedEntries = plausible.filter((entry) => normalized(entry.lemma) === taggedLemma)
      if (taggedEntries.length === 1 && (taggedLemma !== word || plausible.length === 1)) return taggedEntries[0]
    }
    if (infinitive) {
      const verbs = exact.filter((entry) => entry.senses.some((sense) => sense.partOfSpeech === 'verb'))
      if (verbs.length === 1) return verbs[0]
    }
    return plausible.length === 1 ? plausible[0] : undefined
  }

  private germanSense(entry: Entry, position: number, words: string[], tokens: Token[]): number | undefined {
    const next = position + 1
    if (next >= tokens.length || tokens[position].endsClause || tokens[next].sentence !== tokens[position].sentence) return undefined
    const matches = new Set(this.lexicon.germanRules(entry)
      .filter((rule) => rule.kind === 'next' && rule.token === words[next] && rule.sensePosition >= 0 && rule.sensePosition < entry.senses.length)
      .map((rule) => rule.sensePosition))
    return matches.size === 1 ? [...matches][0] : undefined
  }

  private compoundHead(word: string): Entry | undefined {
    const letters = [...word]
    for (let start = 3; start <= letters.length - 5 && letters.length >= 8; start++) {
      const head = letters.slice(start).join('')
      const noun = this.lexicon.entries(head).find((entry) => isCapitalized(entry.lemma))
      if (noun) return noun
      if (this.lexicon.isSkipped(head) || this.lexicon.isFrequent(head)) return undefined
    }
    return undefined
  }

  private separableVerb(position: number, words: string[], tokens: Token[]): { entry: Entry; particle: number } | undefined {
    const sentence = tokens[position].sentence
    if (tokens[position].endsClause) return undefined
    let last = position + 1
    while (last < tokens.length && !tokens[last].endsClause && tokens[last].sentence === sentence) last++
    if (last >= tokens.length || tokens[last].sentence !== sentence) return undefined
    const adjunctOpeners = new Set(['in', 'mit', 'ohne', 'unter', 'über', 'auf', 'aus', 'bei', 'durch', 'für', 'gegen', 'nach', 'von', 'vor', 'zu'])
    const possibleParticles = new Set(['ab', 'an', 'auf', 'aus', 'ein', 'fort', 'her', 'hin', 'los', 'mit', 'nach', 'vor', 'weg', 'weiter', 'zurück', 'zusammen'])
    const positions = [last]
    for (let i = position + 1; i < last; i++) {
      if (possibleParticles.has(words[i]) && adjunctOpeners.has(words[i + 1])) positions.push(i)
    }
    for (const particle of positions) {
      const gap = words.slice(position + 1, particle)
      if (gap.some((word) => coordinators.has(word))) continue
      const entries = this.lexicon.entries(`${words[position]} ${words[particle]}`).filter((entry) => entry.senses.some((sense) => sense.partOfSpeech === 'verb'))
      if (entries.length !== 1) continue
      const entry = entries[0]
      if (this.lexicon.germanRules(entry).some((rule) => rule.kind === 'gap' && rule.sensePosition === -1 && gap.includes(rule.token))) return undefined
      return { entry, particle }
    }
    return undefined
  }

  private lookedUpEntry(word: string, tagged: string | undefined, partOfSpeech: string | undefined): Entry | undefined {
    const entry = this.lexicon.entry(word)
    if (entry) return (partOfSpeech ?? 'verb') === 'verb' ? (this.irregularVerb(word, entry) ?? entry) : entry
    const american = americanSpelling(word)
    const americanEntry = american === undefined ? undefined : this.lexicon.entry(american)
    if (americanEntry) return americanEntry
    if (this.lexicon.isSkipped(word)) return undefined
    const lemma = tagged === undefined ? undefined : normalized(tagged)
    if (lemma !== undefined && lemma !== word) {
      const taggedEntry = this.lexicon.entry(lemma)
      if (taggedEntry) return taggedEntry
    }
    for (const form of baseForms(word)) {
      const base = this.lexicon.entry(form)
      if (base) return base
    }
    return this.adjectiveOfAdverb(word)
  }

  private adjectiveOfAdverb(word: string): Entry | undefined {
    for (const form of adjectiveForms(word)) {
      const entry = this.lexicon.entry(form)
      if (entry?.senses.some((sense) => sense.partOfSpeech === 'adjective')) return entry
    }
    return undefined
  }

  private irregularVerb(word: string, besides: Entry): Entry | undefined {
    const regular = new Set(baseForms(word))
    return this.lexicon
      .entries(word)
      .find((other) => other.id !== besides.id && !regular.has(other.lemma) && other.senses.some((sense) => sense.partOfSpeech === 'verb'))
  }

  private phraseMatches(position: number, words: string[], tokens: Token[]): { entry: Entry; positions: number[] }[] {
    const sentence = tokens[position].sentence
    let sentenceEnd = position
    while (sentenceEnd < tokens.length && tokens[sentenceEnd].sentence === sentence) sentenceEnd++
    const matches: { entry: Entry; positions: number[] }[] = []
    for (const pattern of this.lexicon.phrases(words[position])) {
      const positions = matchedPositions(pattern, position, words, sentenceEnd)
      const entry = positions && hasNounPhraseGaps(positions, tokens, sentenceEnd) && this.lexicon.entryById(pattern.entryId)
      if (positions && entry) matches.push({ entry, positions })
    }
    return matches.sort((a, b) => b.positions.length - a.positions.length)
  }

  private isWorthACard(entry: Entry): boolean {
    const score = this.score(entry)
    return score !== undefined && score >= stopThreshold
  }

  private record(entry: Entry, sentence: string, surface: string, partOfSpeech: string | undefined, position: number, found: Map<string, Found>, contextualSense?: number) {
    const existing = found.get(entry.lemma)
    if (existing) {
      existing.occurrences += 1
      if (existing.contextualSense !== contextualSense) existing.contextualSense = undefined
      if (partOfSpeech) existing.partsOfSpeech.add(partOfSpeech)
      if (existing.sentences.length < sentencesPerWord && !existing.sentences.includes(sentence)) existing.sentences.push(sentence)
      return
    }
    found.set(entry.lemma, {
      entry,
      surface,
      position,
      sentences: [sentence],
      occurrences: 1,
      partsOfSpeech: new Set(partOfSpeech ? [partOfSpeech] : []),
      contextualSense,
    })
  }

  private plainPenalty(entry: Entry): number {
    if (!this.plainWords) return 0
    const phrase = entry.isPhrase || entry.senses.some((sense) => sense.partOfSpeech === 'phrasal verb') ? phrasePenalty : 0
    const meanings = new Set(entry.senses.map((sense) => sense.meaning)).size
    return phrase + Math.min(Math.max(meanings - 1, 0) * extraMeaningPenalty, maximumMeaningPenalty)
  }

  private scoreFound(found: Found): number | undefined {
    return this.scoreSenses(found.entry, found.occurrences, foundSenses(found))
  }

  private senseScore(sense: Sense, entry: Entry): number | undefined {
    if (sense.value < minimumValue || sense.cefr < this.minimum || this.isFamiliar(sense, entry)) return undefined
    let score = sense.value * 10 + (sense.cefr - this.minimum) * 2
    if (sense.role === 'expressive' && this.coreLevel(sense) <= this.minimum) {
      score += expressiveBonus[this.level]
      if (sense.partOfSpeech === 'adjective' || sense.partOfSpeech === 'adverb') score += modifierBonus
    }
    if (entry.flags & internationalFlag) score -= flagPenalty
    return score > 0 ? score : undefined
  }

  private selected(candidates: Scored[], limit: number): Scored[] {
    const pending = [...candidates]
    const chosen: Scored[] = []
    const anchors = new Set<string>()
    while (chosen.length < limit && pending.length > 0) {
      let best = 0
      for (let i = 1; i < pending.length; i++) if (ranksBelow(pending[best], pending[i])) best = i
      const [candidate] = pending.splice(best, 1)
      const anchor = anchorOf(candidate.found.entry)
      if (anchor !== undefined && anchors.has(anchor) && !candidate.isDiscounted) {
        pending.push({ ...candidate, score: candidate.score * anchorDiscount, isDiscounted: true })
        continue
      }
      if (candidate.score < stopThresholdFor(candidate.found.entry)) continue
      chosen.push(candidate)
      if (anchor !== undefined) anchors.add(anchor)
    }
    return chosen
  }

  private isBasic(entry: Entry): boolean {
    const first = entry.senses[0]
    if (!first) return false
    const isCommon = entry.rank !== null && entry.rank <= commonRank
    const isEveryday = entry.rank !== null && entry.rank <= (this.capitalizesNouns ? germanEverydayRank : everydayRank)[this.level]
    return first.cefr < this.minimum || (isCommon && first.value < minimumValue) || isEveryday
  }

  private isFamiliar(sense: Sense, entry: Entry): boolean {
    if (entry.rank === null) return false
    const isPlain = sense.role !== 'expressive' && entry.rank <= plainRank[this.level]
    const isMild = sense.value === minimumValue && sense.cefr === this.minimum && entry.rank <= familiarRank[this.level]
    return isPlain || isMild
  }

  private hasKnownSense(entry: Entry, senses: number[]): boolean {
    return senses.length > 1 && senses.some((index) => entry.senses[index].cefr < this.minimum)
  }

  private coreLevel(sense: Sense): number {
    let level: number | undefined
    for (const word of sense.core) {
      const cefrs = this.lexicon.entry(word)?.senses.map((s) => s.cefr) ?? []
      const lowest = cefrs.length ? Math.min(...cefrs) : 1
      level = level === undefined ? lowest : Math.max(level, lowest)
    }
    return level ?? 1
  }

  private pickedWord(found: Found): PickedWord {
    const candidates = foundSenses(found)
    const senses = candidates
      .filter((index) => this.senseScore(found.entry.senses[index], found.entry) !== undefined)
      .map((index) => wordSense(found.entry.senses[index]))
    const resolved = candidates.length === 1 ? senses[0] : undefined
    const others = found.entry.senses.map((_, index) => index).filter((index) => !candidates.includes(index) && found.entry.senses[index].cefr >= this.minimum)
    return {
      lemma: found.entry.lemma,
      surface: found.surface,
      ipa: found.entry.ipa,
      article: found.entry.article,
      position: found.position,
      sense: resolved,
      senses: resolved ? [] : senses,
      meanings: [...candidates, ...others].map((index) => wordSense(found.entry.senses[index])),
      sentences: resolved ? [] : found.sentences,
    }
  }
}

function matchedPositions(pattern: PhrasePattern, position: number, words: string[], end: number): number[] | undefined {
  const positions = [position]
  let index = position + 1
  for (const word of pattern.words.slice(1)) {
    const limit = Math.min(index + (pattern.isSeparable ? phraseGap : 0), end - 1)
    while (index < limit && words[index] !== word) index++
    if (index > limit || words[index] !== word) return undefined
    positions.push(index)
    index++
  }
  return positions
}

function hasNounPhraseGaps(positions: number[], tokens: Token[], sentenceEnd: number): boolean {
  const gaps = positions.slice(1).flatMap((end, i) => Array.from({ length: end - positions[i] - 1 }, (_, k) => positions[i] + 1 + k))
  if (gaps.length === 0) return true
  if (gaps.some((gap) => isTaggedOutside(tokens[gap]))) return false
  const last = positions.at(-1)!
  const isFollowedByNounPhrase = last + 1 < sentenceEnd && nounPhraseTags.has(tokens[last + 1].tag ?? '')
  return !(tokens[last].tag === 'Preposition' && isFollowedByNounPhrase)
}

function isTaggedOutside(token: Token): boolean {
  const tag = token.tag
  if (!tag || tag === 'OtherWord') return false
  return !nounPhraseTags.has(tag)
}

function canInflect(entry: Entry, word: string): boolean {
  if (entry.lemma === word || word.endsWith('ss')) return true
  const ending = inflectionEndings.find((candidate) => word.endsWith(candidate.suffix))
  if (!ending) return true
  return entry.senses.some((sense) => ending.partsOfSpeech.includes(sense.partOfSpeech))
}

function ranksBelow(lhs: Scored, rhs: Scored): boolean {
  const left = lhs.score + lhs.preference
  const right = rhs.score + rhs.preference
  return left !== right ? left < right : lhs.found.position > rhs.found.position
}

function stopThresholdFor(entry: Entry): number {
  const isExpressive = entry.senses.some((sense) => sense.role === 'expressive' && sense.value >= minimumValue)
  return isExpressive ? expressiveStopThreshold : stopThreshold
}

function anchorOf(entry: Entry): string | undefined {
  return entry.senses.find((sense) => sense.role === 'expressive' && sense.core.length > 0)?.core[0]
}

function candidateSenses(entry: Entry, partOfSpeech: string | undefined): number[] {
  const all = entry.senses.map((_, index) => index)
  if (partOfSpeech === undefined) return all
  const matching = all.filter((index) => entry.senses[index].partOfSpeech === partOfSpeech)
  return matching.length ? matching : all
}

function foundSenses(found: Found): number[] {
  return found.contextualSense === undefined ? candidateSenses(found.entry, onlyPartOfSpeech(found)) : [found.contextualSense]
}

function onlyPartOfSpeech(found: Found): string | undefined {
  return found.partsOfSpeech.size === 1 ? [...found.partsOfSpeech][0] : undefined
}

function wordSense(sense: Sense): WordSense {
  return {
    partOfSpeech: sense.partOfSpeech,
    gloss: sense.gloss,
    meaning: sense.meaning,
    example: sense.example,
    core: sense.role === 'expressive' ? sense.core[0] : undefined,
  }
}

function partOfSpeech(tag: string | null | undefined): string | undefined {
  return tag === 'noun' || tag === 'verb' || tag === 'adjective' || tag === 'adverb' ? tag : undefined
}

function normalized(word: string): string {
  return word.toLowerCase().replaceAll('’', "'")
}

function isCapitalized(surface: string): boolean {
  const first = [...surface][0] ?? ''
  return first !== first.toLowerCase() && first === first.toUpperCase()
}

function isWord(text: string): boolean {
  return length(text) >= 3 && /^\p{L}(?:[\p{L}'-]*\p{L})?$/u.test(text)
}
