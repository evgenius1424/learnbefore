import winkNLP, { type ItemSentence, type ItemToken, type ItsFunction } from 'wink-nlp'
import model from 'wink-eng-lite-web-model'
import { germanTokens } from './german'
import { russianTokens } from './russian'
import type { Language } from './lexicon'
import type { Text, Token } from './picker'

export function tokenize(text: string, language: Language = 'en'): Text {
  return language === 'de' ? germanTokens(text) : language === 'ru' ? russianTokens(text) : englishTokens(text)
}

function englishTokens(text: string): Text {
  const doc = nlp.readDoc(text.replace(/\s+/g, ' '))
  const sentences: string[] = []
  const tokens: Token[] = []
  doc.sentences().each((sentence: ItemSentence) => {
    const index = sentences.push(sentence.out().trim()) - 1
    const tagged: { surface: string; lemma: string; pos: string; isWord: boolean }[] = []
    sentence.tokens().each((token: ItemToken) => {
      tagged.push({ surface: token.out(), lemma: token.out(its.lemma as ItsFunction<string>), pos: token.out(its.pos), isWord: token.out(its.type) === 'word' })
    })
    tagged.forEach((token, position) => {
      if (!token.isWord) return
      const pos = isParticipleBeforeNoun(tagged, position) ? 'ADJ' : token.pos
      tokens.push({
        surface: token.surface,
        lemma: token.lemma,
        pos: partsOfSpeech[pos],
        tag: lexicalClasses[pos] ?? 'OtherWord',
        name: pos === 'PROPN',
        sentence: index,
      })
    })
  })
  return { sentences, tokens: withoutFalseNames(tokens) }
}

const nlp = winkNLP(model, ['sbd', 'pos'])
const its = nlp.its
const partsOfSpeech: Record<string, string | undefined> = {
  NOUN: 'noun',
  PROPN: 'noun',
  VERB: 'verb',
  AUX: 'verb',
  ADJ: 'adjective',
  ADV: 'adverb',
}
const lexicalClasses: Record<string, string | undefined> = {
  NOUN: 'Noun',
  PROPN: 'Noun',
  PRON: 'Pronoun',
  DET: 'Determiner',
  ADJ: 'Adjective',
  NUM: 'Number',
  ADP: 'Preposition',
  VERB: 'Verb',
  AUX: 'Verb',
  ADV: 'Adverb',
  CCONJ: 'Conjunction',
  SCONJ: 'Conjunction',
  PART: 'Particle',
  INTJ: 'Interjection',
}
const modifierOpeners = new Set(['DET', 'NUM', 'ADJ', 'ADP', 'CCONJ', 'PUNCT'])

function withoutFalseNames(tokens: Token[]): Token[] {
  const opensSentence = (position: number) => tokens[position - 1]?.sentence !== tokens[position].sentence
  const names = new Set(tokens.filter((token, position) => token.name && !opensSentence(position)).map((token) => token.surface))
  return tokens.map((token, position) => {
    const next = tokens[position + 1]
    const isInLongerName = next?.name && next.sentence === token.sentence
    if (!token.name || !opensSentence(position) || names.has(token.surface) || isInLongerName) return token
    return { ...token, name: false, pos: undefined, tag: 'OtherWord' }
  })
}

function isParticipleBeforeNoun(tagged: { surface: string; pos: string }[], position: number): boolean {
  const token = tagged[position]
  const previous = tagged[position - 1]
  return (
    token.pos === 'VERB' &&
    /(ed|en)$/i.test(token.surface) &&
    tagged[position + 1]?.pos === 'NOUN' &&
    (previous === undefined || modifierOpeners.has(previous.pos))
  )
}
