export function normalizeSpelling(word: string, language: string): string {
  const lower = word.toLowerCase().replaceAll('’', "'")
  return language === 'ru' ? lower.replaceAll('ё', 'е') : lower
}
