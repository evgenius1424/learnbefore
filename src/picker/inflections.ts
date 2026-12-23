export function baseForms(word: string): string[] {
  const forms: string[] = []
  const y = stripping('ies', word) ?? stripping('ied', word)
  if (y !== undefined) forms.push(y + 'y')
  for (const suffix of ['ing', 'ed']) {
    const stem = stripping(suffix, word)
    if (stem === undefined || !endsInConsonant(stem) || !isPlausibleStem(stem)) continue
    if (hasDoubledEnding(stem)) forms.push(stem.slice(0, -1))
    forms.push(stem, stem + 'e')
  }
  const es = stripping('es', word)
  if (es !== undefined) forms.push(es)
  const s = word.endsWith('ss') ? undefined : stripping('s', word)
  if (s !== undefined) forms.push(s)
  return forms.filter(isPlausibleStem)
}

export function rareBaseForms(word: string): string[] {
  return ['ing', 'ed'].flatMap((suffix) => unsuffixed(suffix, word))
}

export function positiveForms(word: string): string[] {
  return ['est', 'er'].flatMap((suffix) => unsuffixed(suffix, word))
}

export function adjectiveForms(adverb: string): string[] {
  if (!adverb.endsWith('ly') || length(adverb) < 6) return []
  const stem = adverb.slice(0, -2)
  const forms = [stem, adverb.slice(0, -1) + 'e']
  if (stem.endsWith('i')) forms.push(stem.slice(0, -1) + 'y')
  if (stem.endsWith('ical')) forms.push(stem.slice(0, -2))
  if (stem.endsWith('l')) forms.push(adverb.slice(0, -1))
  return forms
}

export function wordFamily(word: string): Set<string> {
  const roots = [word, ...adjectiveForms(word), ...nounRoots(word)]
  return new Set([...roots, ...roots.flatMap(baseForms)])
}

export function americanSpelling(word: string): string | undefined {
  const match = britishEnding.exec(word)
  if (!match || length(word.slice(0, match.index)) < 3) return undefined
  return word.slice(0, match.index) + match[1] + 'z' + match[2]
}

export function length(text: string): number {
  return [...text].length
}

const vowels = new Set(['a', 'e', 'i', 'o', 'u', 'y'])
const nounSuffixes = ['ness', 'ance', 'ence', 'ment', 'ation', 'ion']
const britishEnding = /([iy])s(e|ed|es|ing|ation|ations|er|ers)$/

function nounRoots(word: string): string[] {
  return nounSuffixes.flatMap((suffix) => {
    const stem = stripping(suffix, word)
    if (stem === undefined || length(stem) < 4) return []
    return [stem, stem + 'e', ...(stem.endsWith('i') ? [stem.slice(0, -1) + 'y'] : [])]
  })
}

function stripping(suffix: string, word: string): string | undefined {
  return word.endsWith(suffix) && length(word) > length(suffix) ? word.slice(0, -suffix.length) : undefined
}

function unsuffixed(suffix: string, word: string): string[] {
  const stem = stripping(suffix, word)
  if (stem === undefined) return []
  const forms = [stem, stem + 'e']
  if (stem.endsWith('i')) forms.push(stem.slice(0, -1) + 'y')
  if (endsInConsonant(stem) && stem.at(-1) === stem.at(-2)) forms.push(stem.slice(0, -1))
  return forms.filter(isPlausibleStem)
}

function endsInConsonant(stem: string): boolean {
  return stem.length > 0 && !vowels.has(stem.at(-1)!)
}

function hasDoubledEnding(stem: string): boolean {
  const tail = [...stem].slice(-2)
  return tail.length === 2 && tail[0] === tail[1] && !['l', 's', 'f', 'z'].includes(tail[1])
}

function isPlausibleStem(stem: string): boolean {
  return length(stem) >= 3 && [...stem].some((c) => vowels.has(c))
}
