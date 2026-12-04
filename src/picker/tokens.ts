import winkNLP, { type ItemSentence, type ItemToken, type ItsFunction } from 'wink-nlp'
import model from 'wink-eng-lite-web-model'
import type { Text, Token } from './picker'

export function tokenize(text: string): Text {
  const doc = nlp.readDoc(text.replace(/\s+/g, ' '))
  const sentences: string[] = []
  const tokens: Token[] = []
  doc.sentences().each((sentence: ItemSentence) => {
    const index = sentences.push(sentence.out().trim()) - 1
    sentence.tokens().each((token: ItemToken) => {
      if (token.out(its.type) !== 'word') return
      const pos = token.out(its.pos)
      tokens.push({ surface: token.out(), lemma: token.out(its.lemma as ItsFunction<string>), pos: partsOfSpeech[pos], name: pos === 'PROPN', sentence: index })
    })
  })
  return { sentences, tokens }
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
