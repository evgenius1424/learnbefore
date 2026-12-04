import { strFromU8, unzipSync } from 'fflate'
import { readEpub } from './formats/epub'
import { isFb2, readFb2 } from './formats/fb2'
import { isMobi, readMobi } from './formats/mobi'
import { readDocx, readOdt } from './formats/office'
import { isRtf, rtfText } from './formats/rtf'
import { blocksFromHtml, chapters, chaptersFromBlocks, clean, decodeText, html, subtitles, type BookText } from './text'

export type { BookText, ChapterText } from './text'
export { chapters, subtitles } from './text'

export const acceptedFiles = '.epub,.pdf,.mobi,.azw,.azw3,.prc,.fb2,.docx,.odt,.rtf,.html,.htm,.xhtml,.txt,.md,.srt,.vtt,.zip'

export async function readFile(file: File): Promise<BookText> {
  return readBytes(new Uint8Array(await file.arrayBuffer()), file.name)
}

export async function readBytes(bytes: Uint8Array, name: string): Promise<BookText> {
  const title = name.replace(/^.*\//, '').replace(knownExtensions, '')
  const start = strFromU8(bytes.subarray(0, 1024), true)
    .replace(/^\uFEFF/, '')
    .trimStart()
  if (isZip(bytes)) return readZip(unzipSync(bytes), title)
  if (start.startsWith('%PDF')) return (await import('./formats/pdf')).readPdf(bytes, title)
  if (isMobi(bytes)) return readMobi(bytes, title)
  if (isFb2(start)) return readFb2(bytes, title)
  if (isRtf(start)) return { title, chapters: chapters(rtfText(strFromU8(bytes, true))) }
  if (/^\s*(<!doctype html|<html|<\?xml[^>]*>\s*<html)/i.test(start) || /\.x?html?$/i.test(name)) return readHtml(decodeText(bytes), title)
  const text = decodeText(bytes)
  if (/\.(srt|vtt)$/i.test(name) || /^WEBVTT|^\d+\r?\n\d\d:\d\d:\d\d[,.]\d+ -->/.test(start))
    return { title, chapters: [{ name: 'the video', text: subtitles(text) }] }
  return { title, chapters: chapters(text) }
}

export async function readFolder(folder: FileSystemDirectoryEntry): Promise<BookText> {
  const files: Record<string, Uint8Array> = {}
  const walk = async (directory: FileSystemDirectoryEntry, prefix: string): Promise<void> => {
    for (const entry of await entries(directory)) {
      if (entry.isDirectory) await walk(entry as FileSystemDirectoryEntry, `${prefix}${entry.name}/`)
      else files[prefix + entry.name] = new Uint8Array(await (await fileOf(entry as FileSystemFileEntry)).arrayBuffer())
    }
  }
  await walk(folder, '')
  return readZip(files, folder.name.replace(knownExtensions, ''))
}

export function readPasted(text: string): BookText {
  const firstLine = text.trim().split('\n')[0].trim()
  const title = firstLine.length > 0 && firstLine.length <= 60 ? firstLine : 'Pasted text'
  return { title, chapters: chapters(text) }
}

const knownExtensions = /(\.(epub|pdf|mobi|azw3?|prc|fb2|docx|odt|rtf|x?html?|txt|md|srt|vtt|zip))+$/i

async function readZip(files: Record<string, Uint8Array>, title: string): Promise<BookText> {
  const paths = Object.keys(files)
  if (paths.some((path) => path.endsWith('META-INF/container.xml'))) return readEpub(files, title)
  if (files['word/document.xml']) return readDocx(files, title)
  if (files['content.xml'] && files['mimetype'] && strFromU8(files['mimetype']).includes('opendocument.text')) return readOdt(files, title)
  const books = paths.filter((path) => !path.startsWith('__MACOSX/') && knownExtensions.test(path) && !/\.zip$/i.test(path))
  if (books.length === 1) return readBytes(files[books[0]], books[0])
  throw new Error('This file is not a book')
}

function readHtml(source: string, title: string): BookText {
  const doc = html(source)
  return { title: clean(doc.title) || title, chapters: chaptersFromBlocks(blocksFromHtml(doc.body)) }
}

function isZip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

function entries(directory: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = directory.createReader()
  const all: FileSystemEntry[] = []
  return new Promise((resolve, reject) => {
    const next = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) return resolve(all)
        all.push(...batch)
        next()
      }, reject)
    next()
  })
}

function fileOf(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject))
}
