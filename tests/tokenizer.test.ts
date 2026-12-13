import { expect, test } from 'vite-plus/test'
import type { Language, Lexicon } from '../src/picker/lexicon'
import { iosWordLimit, pickWords } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { germanGoldens, germanLexicon, goldens, levels, lexicon, russianGoldens, russianLexicon, type Golden } from './fixtures'

test('picks mostly the same English words as iOS from raw text', () => {
  expect(sharedPicks(goldens, lexicon, 'en')).toBeGreaterThan(0.95)
})

test('picks mostly the same German words as iOS from raw text', () => {
  expect(sharedPicks(germanGoldens, germanLexicon, 'de')).toBeGreaterThan(0.93)
})

test('picks mostly the same Russian words as iOS from raw text', () => {
  expect(sharedPicks(russianGoldens, russianLexicon, 'ru')).toBeGreaterThan(0.93)
})

function sharedPicks(all: Golden[], lexicon: Lexicon, language: Language): number {
  let shared = 0
  let total = 0
  const rows: string[] = []
  for (const golden of all) {
    const text = tokenize(golden.text, language)
    for (const level of levels) {
      const ios = golden.picks[level].limited.map((pick) => pick.lemma)
      const web = new Set(pickWords(lexicon, text, level, { limit: iosWordLimit }).map((pick) => pick.lemma))
      const same = ios.filter((lemma) => web.has(lemma)).length
      shared += same
      total += ios.length
      if (level === 'comfortable')
        rows.push(
          `${golden.name}: ${same}/${ios.length}  ios only: ${ios.filter((l) => !web.has(l)).join(', ')}  web only: ${[...web].filter((l) => !ios.includes(l)).join(', ')}`,
        )
    }
  }
  console.log(rows.join('\n') + `\n${language} overall ${shared}/${total} = ${((shared / total) * 100).toFixed(1)}%`)
  return total ? shared / total : 1
}
