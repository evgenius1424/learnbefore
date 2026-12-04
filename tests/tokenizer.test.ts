import { expect, test } from 'vite-plus/test'
import { iosWordLimit, pickWords } from '../src/picker/picker'
import { tokenize } from '../src/picker/tokens'
import { goldens, levels, lexicon } from './fixtures'

test('picks mostly the same words as iOS from raw text', () => {
  let shared = 0
  let total = 0
  const rows: string[] = []
  for (const golden of goldens) {
    const text = tokenize(golden.text)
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
  console.log(rows.join('\n') + `\noverall ${shared}/${total} = ${((shared / total) * 100).toFixed(1)}%`)
  expect(shared / total).toBeGreaterThan(0.95)
})
