export function normalizeSpelling(word: string, language: string): string {
  const lower = word.toLowerCase().replaceAll('’', "'")
  return language === 'ru' ? cleanRussianSpelling(word).toLowerCase().replaceAll('ё', 'е') : lower
}

const cyrillic = /[А-Яа-яЁёѣіѳѵѢІѲѴ]/u
const ocr: Record<string, string> = Object.fromEntries([...'aceopxyABCEHKMOPTX'].map((letter, i) => [letter, [...'асеорхуАВСЕНКМОРТХ'][i]]))
const preReform: Record<string, string> = Object.fromEntries([...'ѣіѳѵѢІѲѴ'].map((letter, i) => [letter, [...'еифиЕИФИ'][i]]))

// Match RussianSpelling.cleaned in the iOS picker before tokenization and lookup.
export function cleanRussianSpelling(text: string): string {
  return text.replace(/[\u0301\u0300]/gu, '').replace(/[A-Za-zА-Яа-яЁёѣіѳѵѢІѲѴ]+/gu, (word) => {
    const repairOCR = cyrillic.test(word)
    const letters = [...word].map((letter) => {
      const repaired = repairOCR ? (ocr[letter] ?? letter) : letter
      return preReform[repaired] ?? repaired
    })
    if (letters.at(-1) === 'ъ' || letters.at(-1) === 'Ъ') letters.pop()
    return letters.join('')
  })
}
