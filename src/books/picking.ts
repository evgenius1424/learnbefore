import type { WireChapter } from './cards'
import type { BookText } from './importing'
import type { Chapter } from './model'
import type { Language } from '../picker/lexicon'
import type { ComfortLevel } from '../picker/picker'
import type { PickEvent, PickRequest } from '../picker/worker'

export function warmPicker(): Promise<void> {
  warming ??= send({ warm: true }, () => {}).then(() => undefined)
  return warming
}

export async function pickChapters(
  book: BookText,
  language: Language,
  level: ComfortLevel,
  known: string[],
  onChapter: (index: number) => void,
): Promise<Chapter[]> {
  const chapters: Chapter[] = book.chapters.map((chapter) => ({ name: chapter.name, words: [] }))
  await send({ chapters: book.chapters, language, level, known }, (event) => {
    if (event.type !== 'chapter') return
    chapters[event.index].words = event.words
    onChapter(event.index)
  })
  return chapters.filter((chapter) => chapter.words.length > 0)
}

export async function fillSenses(chapters: WireChapter[], language: Language, level: ComfortLevel): Promise<Chapter[]> {
  let filled: Chapter[] = []
  await send({ fill: chapters, language, level }, (event) => {
    if (event.type === 'filled') filled = event.chapters
  })
  return filled
}

let worker: Worker | undefined
let warming: Promise<void> | undefined
let nextId = 1
const listeners = new Map<number, (event: PickEvent) => void>()

function send(request: Omit<PickRequest, 'id'> & Partial<PickRequest>, onEvent: (event: PickEvent) => void): Promise<void> {
  const id = nextId++
  return new Promise((resolve, reject) => {
    listeners.set(id, (event) => {
      onEvent(event)
      if (event.type === 'chapter' || event.type === 'filled') return
      listeners.delete(id)
      if (event.type === 'done') resolve()
      else {
        warming = undefined
        reject(new Error(event.message))
      }
    })
    picker().postMessage({ ...request, id } as PickRequest)
  })
}

function picker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('../picker/worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<PickEvent>) => listeners.get(data.id)?.(data)
  worker.onerror = (event) => {
    for (const listener of listeners.values()) listener({ id: 0, type: 'error', message: event.message || 'The word picker stopped' })
    listeners.clear()
    worker?.terminate()
    worker = undefined
    warming = undefined
  }
  return worker
}
