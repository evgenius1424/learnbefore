import { expect, test } from 'vite-plus/test'
import { germanTokens } from '../src/picker/german'
import { pickWords, type Level } from '../src/picker/picker'
import { germanLexicon } from './fixtures'

function picks(text: string, level: Level = 'gettingBy') {
  return pickWords(germanLexicon, germanTokens(text), level)
}

test('German verbs with overlapping inflections resolve or abstain rather than choosing an entry ID', () => {
  expect(picks('Er rastete nicht.').map((word) => word.lemma)).toContain('rasten')
  expect(picks('Um hier zu rasten.').map((word) => word.lemma)).toContain('rasten')
  expect(picks('Wir rasten.').map((word) => word.lemma)).not.toContain('rasen')
  expect(picks('Wir rasten.').map((word) => word.lemma)).not.toContain('rasten')
  const text = germanTokens('Die Wagen rasten.')
  const token = text.tokens.find((item) => item.surface === 'rasten')!
  token.lemma = 'rasen'
  token.pos = 'verb'
  expect(pickWords(germanLexicon, text, 'gettingBy').map((word) => word.lemma)).toContain('rasen')
})

test('German separable verbs distinguish hand gestures, literal violence and prepositions', () => {
  expect(picks('Entsetzt schlug die Dame ihre Hände zusammen.').map((word) => word.lemma)).not.toContain('zusammenschlagen')
  expect(picks('Er schlug ihn zusammen.').map((word) => word.lemma)).toContain('zusammenschlagen')
  expect(picks('Er fing den Ball an der Wand.').map((word) => word.lemma)).not.toContain('anfangen')
  expect(picks('Er fing den Ball, und sie kam an.').map((word) => word.lemma)).not.toContain('anfangen')
})

test('a particle before an adjunct can identify an uncommon but useful split verb', () => {
  const scolding = picks('Er schnurrte Heidi an in einer Weise.')
  expect(scolding.map((word) => word.lemma)).not.toContain('schnurren')
  expect(scolding.find((word) => word.lemma === 'anschnurren')?.sense?.gloss).toBe('grob anreden')
  expect(picks('Die Katze schnurrte.').map((word) => word.lemma)).toContain('schnurren')
})

test('contextual sense evidence selects the meaning used as the primary card', () => {
  const modest = picks('Ein paar bescheidenen Vergnügungen.', 'comfortable').find((word) => word.lemma === 'bescheiden')
  expect(modest?.sense?.gloss).toBe('einfach, eher gering')
  expect(modest?.meanings[0]?.gloss).toBe('einfach, eher gering')
  const acrossClause = picks('Bescheiden, Vergnügungen.', 'comfortable').find((word) => word.lemma === 'bescheiden')
  expect(acrossClause?.sense?.gloss).not.toBe('einfach, eher gering')
})

test('German lexicon contains corrected, non-circular definitions', () => {
  expect(germanLexicon.entry('Eifersucht')?.senses[0]?.gloss).toBe('Angst vor Verlust')
  expect(germanLexicon.entry('Entschluss')?.senses[0]?.gloss).toBe('feste Entscheidung')
  expect(germanLexicon.entry('vornehm')?.senses[0]?.gloss).toBe('elegant, fein')
})
