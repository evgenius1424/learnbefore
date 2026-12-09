import { expect, test } from 'vite-plus/test'
import initSqlJs from 'sql.js'
import { Lexicon } from '../src/picker/lexicon'
import { pickWords } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { detectLanguage, isForeign, withoutForeignSentences } from '../src/books/language'
import { sharedSpellings } from '../src/words/record'

test('finds nouns through lowercase forms and keeps their case', () => {
  const [entry] = lexicon.entries('dämmerungen')
  expect(entry.lemma).toBe('Dämmerung')
  expect(entry.article).toBe('die')
})

test('picks capitalized nouns inside a sentence', () => {
  const word = pick('Sie gingen in der Dämmerung nach Hause.').find((word) => word.lemma === 'Dämmerung')
  expect(word?.article).toBe('die')
})

test('joins a split separable verb with its particle', () => {
  expect(lemmas('Er fing langsam an.')).toEqual(['anfangen'])
  expect(lemmas('Sie hatte schon angefangen.')).toEqual(['anfangen'])
})

test('leaves a particle that ends another clause', () => {
  expect(lemmas('Er fing den Ball, und sie kam an.')).not.toContain('anfangen')
  expect(lemmas('Er fing den Ball und sah ihn an.')).not.toContain('anfangen')
})

test('joins a particle that comes before an infinitive or a prepositional phrase', () => {
  expect(lemmas('Er fing an zu lachen.')).toEqual(['anfangen'])
  expect(lemmas('Er fing an mit einem Lied.')).toContain('anfangen')
  expect(lemmas('Er fing den Ball an der Wand.')).not.toContain('anfangen')
})

test('follows a tagger lemma only to its own entry', () => {
  const text = {
    sentences: ['Sie hauste.'],
    tokens: [
      { surface: 'Sie', name: false, sentence: 0 },
      { surface: 'hauste', lemma: 'hause', pos: 'verb', name: false, endsClause: true, sentence: 0 },
    ],
  }
  expect(pickWords(lexicon, text, 'gettingBy').map((word) => word.lemma)).not.toContain('hausen')
})

test('never reads a capitalized noun as a verb', () => {
  expect(lemmas('Sie arbeitet heute zu Hause.')).toEqual([])
})

test('tells a noun from a verb spelled the same', () => {
  const found = lemmas('Nach dem Essen wollten wir nicht mehr essen.')
  expect(found).toContain('Essen')
  expect(found).toContain('essen')
})

test('prefers the word itself over the verb it comes from', () => {
  expect(lemmas('Ruhe ist entscheidend.')).toEqual(['entscheidend'])
})

test('leaves out everyday words even for new readers', () => {
  expect(lemmas('Mir fehlen die Worte.')).toEqual([])
})

test('teaches the last part of an unknown compound only when it is worth a card', () => {
  expect(lemmas('Sie sprach vom alten Taufgelübde.')).toEqual(['Gelübde'])
  expect(lemmas('Er saß im hellen Arbeitszimmer.')).toEqual([])
  expect(lemmas('Sie faltete die Kleidungsstücke.')).toEqual([])
})

test('splits German sentences but not after abbreviations or ordinals', () => {
  expect(tokenize('Er kam am 3. Mai, d. h. spät. Dann ging er.', 'de').sentences).toEqual(['Er kam am 3. Mai, d. h. spät.', 'Dann ging er.'])
})

test('tells German books from English ones', () => {
  expect(detectLanguage({ title: '', chapters: [{ name: '', text: 'Sie gingen in der Dämmerung nach Hause, und es war still.' }] })).toBe('de')
  expect(detectLanguage({ title: '', chapters: [{ name: '', text: 'They walked home in the dusk, and it was quiet.' }] })).toBe('en')
})

const schema = `
CREATE TABLE entries (id INTEGER PRIMARY KEY, lemma TEXT NOT NULL UNIQUE, phrase INTEGER NOT NULL, separable INTEGER NOT NULL,
    rank INTEGER, flags INTEGER NOT NULL, gender TEXT NOT NULL DEFAULT '');
CREATE TABLE forms (form TEXT NOT NULL, entry_id INTEGER NOT NULL, PRIMARY KEY (form, entry_id)) WITHOUT ROWID;
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE senses (entry_id INTEGER NOT NULL, position INTEGER NOT NULL, pos TEXT NOT NULL, cefr INTEGER NOT NULL,
    value INTEGER NOT NULL, gloss TEXT NOT NULL, definition TEXT NOT NULL, example TEXT NOT NULL, role TEXT NOT NULL,
    core TEXT NOT NULL, adds TEXT NOT NULL, polarity TEXT NOT NULL, PRIMARY KEY (entry_id, position)) WITHOUT ROWID;
CREATE TABLE skips (word TEXT PRIMARY KEY, reason TEXT NOT NULL) WITHOUT ROWID;
INSERT INTO meta VALUES ('version', 'test');
`

const rows = `
INSERT INTO entries VALUES (1, 'essen', 0, 0, 20000, 0, '');
INSERT INTO entries VALUES (2, 'Essen', 0, 0, 20000, 0, 'n');
INSERT INTO entries VALUES (3, 'Dämmerung', 0, 0, 20000, 0, 'f');
INSERT INTO entries VALUES (4, 'anfangen', 0, 1, 20000, 0, '');
INSERT INTO entries VALUES (5, 'hausen', 0, 0, 20000, 0, '');
INSERT INTO entries VALUES (9, 'Gelübde', 0, 0, 20000, 0, 'n');
INSERT INTO senses VALUES (9, 0, 'noun', 5, 3, 'feierliches Versprechen', 'ein feierliches Versprechen', 'Sie hielt ihr Gelübde.', 'essential', '', '', 'neutral');
INSERT INTO skips VALUES ('zimmer', 'plain');
INSERT INTO entries VALUES (10, 'Tücke', 0, 0, 20000, 0, 'f');
INSERT INTO senses VALUES (10, 0, 'noun', 5, 3, 'Hinterlist', 'eine heimliche Bosheit', 'Die Tücke des Objekts.', 'essential', '', '', 'neutral');
INSERT INTO entries VALUES (8, 'fehlen', 0, 0, 700, 0, '');
INSERT INTO senses VALUES (8, 0, 'verb', 3, 3, 'nicht da sein', 'nicht da sein', 'Es fehlt Geld.', 'essential', '', '', 'neutral');
INSERT INTO entries VALUES (6, 'entscheiden', 0, 0, 20000, 0, '');
INSERT INTO entries VALUES (7, 'entscheidend', 0, 0, 20000, 0, '');
INSERT INTO senses VALUES (6, 0, 'verb', 4, 3, 'wählen', 'eine Wahl treffen', 'Er entscheidet schnell.', 'essential', '', '', 'neutral');
INSERT INTO senses VALUES (7, 0, 'adjective', 4, 3, 'sehr wichtig', 'sehr wichtig für das Ergebnis', 'Das ist entscheidend.', 'essential', '', '', 'neutral');
INSERT INTO senses VALUES (1, 0, 'verb', 4, 3, 'speisen', 'Nahrung zu sich nehmen', 'Wir essen spät.', 'essential', '', '', 'neutral');
INSERT INTO senses VALUES (2, 0, 'noun', 4, 3, 'Mahlzeit', 'eine Mahlzeit', 'Das Essen war kalt.', 'essential', '', '', 'neutral');
INSERT INTO senses VALUES (3, 0, 'noun', 4, 3, 'Abendlicht', 'die Zeit, wenn es dunkel wird', 'In der Dämmerung kam er heim.', 'essential', '', '', 'neutral');
INSERT INTO senses VALUES (5, 0, 'verb', 5, 3, 'schlecht wohnen', 'an einem schlechten Ort wohnen', 'Sie hausten im Keller.', 'expressive', 'wohnen', 'manner', 'negative');
INSERT INTO senses VALUES (4, 0, 'verb', 4, 3, 'beginnen', 'mit etwas beginnen', 'Sie fing zu lachen an.', 'essential', '', '', 'neutral');
INSERT INTO forms VALUES ('essen', 1), ('essen', 2), ('dämmerung', 3), ('dämmerungen', 3),
    ('hause', 5), ('hausen', 5), ('anfangen', 4), ('angefangen', 4), ('fing an', 4), ('fängt an', 4),
    ('entscheiden', 6), ('entscheidend', 6), ('entscheidend', 7), ('fehlen', 8), ('gelübde', 9), ('tücke', 10);
`

const lexicon = await makeLexicon()

function pick(text: string) {
  return pickWords(lexicon, tokenize(text, 'de'), 'gettingBy')
}

function lemmas(text: string): string[] {
  return pick(text).map((word) => word.lemma)
}

async function makeLexicon(): Promise<Lexicon> {
  const sql = await initSqlJs()
  const db = new sql.Database()
  db.exec(schema + rows)
  const database = db.export()
  db.close()
  return new Lexicon(sql, {
    language: 'de',
    database,
    stopWords: ['der', 'die', 'das', 'dem', 'den', 'und', 'er', 'sie', 'wir', 'in', 'nach'].join('\n'),
    pronunciations: '',
    frequency: 'stücke',
  })
}

test('names other languages instead of guessing English', () => {
  expect(
    detectLanguage({
      title: '',
      chapters: [{ name: '', text: 'Elle marchait lentement le long de la route et pensait à la lettre qui était dans sa poche.' }],
    }),
  ).toBe('other')
  expect(detectLanguage({ title: '', chapters: [{ name: '', text: 'Der Vorleser' }] })).toBeUndefined()
})

test('skips sentences in another language', () => {
  const text = 'He sang quietly to himself. „Ich weiß nicht, was soll es bedeuten, dass ich so traurig bin.“ Then he stopped.'
  expect(withoutForeignSentences(text, 'en')).not.toContain('traurig')
  expect(withoutForeignSentences(text, 'en')).toContain('Then he stopped.')
  expect(isForeign('Gift, he said.', 'en')).toBe(false)
})

test('marks only words spelled the same in two languages', () => {
  expect(
    sharedSpellings([
      { lemma: 'Gift', language: 'de' },
      { lemma: 'gift', language: 'en' },
      { lemma: 'wistful', language: 'en' },
    ]),
  ).toEqual(new Set(['gift']))
})
