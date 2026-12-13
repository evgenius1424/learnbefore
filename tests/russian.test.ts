import { expect, test } from 'vite-plus/test'
import initSqlJs from 'sql.js'
import { detectText, isForeign, supportedLanguage, withoutForeignSentences } from '../src/books/language'
import { Lexicon } from '../src/picker/lexicon'
import { normalizeSpelling } from '../src/picker/spelling'
import { tokenize } from '../src/picker/tokens'

test('detects Russian and preserves Ukrainian as an unsupported language', () => {
  expect(detectText('Он был в доме, и она сказала, что это не так, но они уже ушли.')).toBe('ru')
  expect(detectText('Він був у будинку, і вона сказала, що це не так, але вони вже пішли.')).toBe('other')
  expect(detectText('Это пример текста на неизвестном кириллическом языке.')).toBe('other')
  expect(detectText('The man was in the house and he knew that she had gone.')).toBe('en')
  expect(detectText('Er war in dem Haus und sie wusste, dass er gegangen war.')).toBe('de')
  expect(supportedLanguage('ru')).toBe('ru')
  expect(supportedLanguage('uk')).toBeUndefined()
})

test('keeps Russian punctuation, abbreviations, and hyphenated words', () => {
  const parsed = tokenize('В 2024 г. Он увидел Санкт-Петербург и сказал: «Всё хорошо!» Потом ушёл.', 'ru')
  expect(parsed.sentences).toEqual(['В 2024 г. Он увидел Санкт-Петербург и сказал: «Всё хорошо!»', 'Потом ушёл.'])
  expect(parsed.tokens.map((token) => token.surface)).toContain('Санкт-Петербург')
  expect(parsed.tokens.map((token) => token.surface)).toContain('Всё')
  expect(parsed.tokens.find((token) => token.surface === 'Потом')?.sentence).toBe(1)
})

test('normalizes Russian yo only for Russian lookups', async () => {
  expect(normalizeSpelling('Ёлка', 'ru')).toBe('елка')
  expect(normalizeSpelling('Ёлка', 'de')).toBe('ёлка')
  const sql = await initSqlJs()
  const db = new sql.Database()
  db.exec(`
    CREATE TABLE meta (key TEXT, value TEXT);
    CREATE TABLE entries (id INTEGER, lemma TEXT, phrase INTEGER, separable INTEGER, rank INTEGER, flags INTEGER, gender TEXT);
    CREATE TABLE forms (form TEXT, entry_id INTEGER);
    CREATE TABLE senses (entry_id INTEGER, position INTEGER, pos TEXT, cefr INTEGER, value INTEGER, gloss TEXT, definition TEXT, example TEXT, role TEXT, core TEXT, adds TEXT);
    CREATE TABLE skips (word TEXT);
    INSERT INTO entries VALUES (1, 'ёлка', 0, 0, 1000, 0, '');
    INSERT INTO forms VALUES ('ёлки', 1);
    INSERT INTO skips VALUES ('всё');
  `)
  const lexicon = new Lexicon(sql, { language: 'ru', database: db.export(), stopWords: 'всё', pronunciations: 'елка\t/jolka/' })
  db.close()
  expect(lexicon.entry('елка')?.lemma).toBe('ёлка')
  expect(lexicon.entry('ёлка')?.ipa).toBe('jolka')
  expect(lexicon.entries('елки')[0]?.lemma).toBe('ёлка')
  expect(lexicon.isStopWord('все')).toBe(true)
  expect(lexicon.isSkipped('все')).toBe(true)
})

test('filters foreign sentences from Russian without dropping Russian text', () => {
  const text = 'Он был в доме, и она сказала, что это хорошо. The man was in the house and he said it was fine. Потом они ушли домой.'
  expect(isForeign('The man was in the house and he said it was fine.', 'ru')).toBe(true)
  expect(withoutForeignSentences(text, 'ru')).not.toContain('the house')
  expect(withoutForeignSentences(text, 'ru')).toContain('Потом они ушли')
})
