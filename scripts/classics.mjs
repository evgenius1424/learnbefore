import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import wordnet from 'wordnet-db'

const downloads = 'node_modules/.cache/classics'
const only = process.argv.slice(2)

const server = await createServer({ configFile: false, logLevel: 'error', server: { port: 4318, ws: false }, optimizeDeps: { entries: [] } })
await server.listen()
const executablePath = process.env.CHROME_PATH
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto('http://localhost:4318/robots.txt')
  const { openLexicon, pickClassic } = await server.ssrLoadModule('/src/pages/picking.ts')
  const { baseForms } = await server.ssrLoadModule('/src/picker/inflections.ts')
  const books = JSON.parse(await readFile('classics/books.json', 'utf8'))
  await mkdir(downloads, { recursive: true })
  const lexicons = {}
  const leaveOut = JSON.parse(await readFile('classics/leave-out.json', 'utf8'))
  const isClear = { en: await clearEnglish(baseForms, new Set(leaveOut.en)), de: clearGerman(new Set(leaveOut.de)) }
  for (const book of books) {
    if (only.length && !only.includes(book.slug)) continue
    const text = await readInBrowser(page, await download(book.gutenberg))
    lexicons[book.language] ??= await openLexicon(book.language)
    const chapters = pickClassic(lexicons[book.language], book, text, isClear[book.language])
    await writeFile(`classics/${book.slug}.json`, JSON.stringify(chapters, null, 1) + '\n')
    console.log(`${book.slug}: ${chapters.length} chapters, ${chapters.flatMap((chapter) => chapter.words).length} words`)
  }
} finally {
  await browser.close()
  await server.close()
}

function readInBrowser(page, epub) {
  return page.evaluate(async (encoded) => {
    const { readBytes } = await import('/src/books/importing.ts')
    return readBytes(
      Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)),
      'book.epub',
    )
  }, epub.toString('base64'))
}

async function download(id) {
  const path = `${downloads}/${id}.epub`
  if (existsSync(path)) return readFile(path)
  const response = await fetch(`https://www.gutenberg.org/ebooks/${id}.epub.noimages`)
  if (!response.ok) throw new Error(`Project Gutenberg answered ${response.status} for ${id}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  await writeFile(path, bytes)
  return bytes
}

async function clearEnglish(baseForms, leaveOut) {
  const meanings = new Map()
  const verbs = new Set()
  for (const file of ['noun', 'verb', 'adj', 'adv']) {
    for (const line of (await readFile(`${wordnet.path}/index.${file}`, 'utf8')).split('\n')) {
      const [lemma, , count] = line.split(' ')
      if (!lemma) continue
      meanings.set(lemma, (meanings.get(lemma) ?? 0) + Number(count))
      if (file === 'verb') verbs.add(lemma)
    }
  }
  const isParticiple = (word) => baseForms(word).some((form) => verbs.has(form))
  return ({ lemma, surface, partOfSpeech }) =>
    meanings.get(lemma) === 1 &&
    !leaveOut.has(lemma) &&
    !(partOfSpeech === 'adjective' && isParticiple(lemma)) &&
    !(surface.endsWith('ly') && !lemma.endsWith('ly'))
}

function clearGerman(leaveOut) {
  const start = (word) => word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').slice(0, 2)
  return ({ lemma, surface }) => !leaveOut.has(lemma) && start(lemma) === start(surface)
}
