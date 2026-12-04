import type { BookText } from './importing'
import type { Chapter } from './model'
import type { Level } from '../picker/picker'
import type { PickEvent, PickRequest } from '../picker/worker'

export function pickChapters(book: BookText, level: Level, known: string[], onChapter: (index: number) => void): Promise<Chapter[]> {
  const worker = new Worker(new URL('../picker/worker.ts', import.meta.url), { type: 'module' })
  const chapters: Chapter[] = book.chapters.map((chapter) => ({ name: chapter.name, words: [] }))
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<PickEvent>) => {
      if (data.type === 'chapter') {
        chapters[data.index].words = data.words
        onChapter(data.index)
      } else {
        worker.terminate()
        if (data.type === 'done') resolve(chapters.filter((chapter) => chapter.words.length > 0))
        else reject(new Error(data.message))
      }
    }
    worker.onerror = (event) => {
      worker.terminate()
      reject(new Error(event.message))
    }
    worker.postMessage({ chapters: book.chapters, level, known } satisfies PickRequest)
  })
}
