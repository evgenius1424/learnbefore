import { useEffect, useState } from 'react'
import { Textarea } from '@ui-sdk/react/textarea'
import { acceptedFiles, readFile, readFolder, readPasted, type BookText } from '../../books/importing'
import type { Book } from '../../books/model'
import { warmPicker } from '../../books/picking'
import { addBook, type Reader } from '../../books/preparing'
import { UploadIcon } from '../parts'

export default function AddBook({ reader, added }: { reader: Reader; added: (book: Book) => void }) {
  const [pasted, setPasted] = useState('')
  const [reading, setReading] = useState<{ text: BookText; ready: Set<number> }>()
  const [problem, setProblem] = useState('')
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    warmPicker().catch(() => {})
  }, [])

  const start = async (load: () => Promise<BookText>) => {
    setProblem('')
    try {
      const text = await load()
      if (text.chapters.length) setReading({ text, ready: new Set() })
      const book = await addBook(text, reader, (index) => setReading((current) => current && { ...current, ready: new Set(current.ready).add(index) }))
      added(book)
    } catch (error) {
      setReading(undefined)
      setProblem(error instanceof Error ? error.message : String(error))
    }
  }
  const chooseFile = (file: File | undefined) => {
    if (file) void start(() => readFile(file))
  }
  const submit = () => {
    if (pasted.trim()) void start(async () => readPasted(pasted))
  }

  if (reading) {
    const progress = reading.ready.size / reading.text.chapters.length
    return (
      <div className="narrow">
        <p className="reading">Reading {reading.text.title}</p>
        <div className="bar">
          <div style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <ol className="progress">
          {reading.text.chapters.map((chapter, index) => (
            <li key={index} className={reading.ready.has(index) ? 'ready' : ''}>
              {chapter.name}
            </li>
          ))}
        </ol>
      </div>
    )
  }

  return (
    <div className="narrow form">
      <h1 className="title">Add a book</h1>
      <p className="add-book-intro">Choose a book file or paste a chapter. We’ll find the words to learn before you read.</p>
      <label
        className={dragging ? 'drop dragging' : 'drop'}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          const entry = event.dataTransfer.items[0]?.webkitGetAsEntry()
          if (entry?.isDirectory) void start(() => readFolder(entry as FileSystemDirectoryEntry))
          else chooseFile(event.dataTransfer.files[0])
        }}
      >
        <UploadIcon />
        <span className="big">Drop a book</span>
        <span className="muted">or choose a file</span>
        <span className="small muted">EPUB, PDF, Kindle, Word and more</span>
        <input type="file" accept={acceptedFiles} onChange={(event) => chooseFile(event.target.files?.[0])} />
      </label>
      <label className="field">
        <span>Or paste text</span>
        <Textarea
          className="paste"
          autoResize
          value={pasted}
          onValueChange={setPasted}
          submitShortcut="mod+enter"
          onSubmit={submit}
          placeholder="A chapter or a whole book"
        />
      </label>
      <p className="add-book-privacy">Processed on this device. No account needed.</p>
      {problem && <p className="problem">{problem}</p>}
      {pasted.trim() && (
        <div className="paste-actions">
          <button className="primary large" onClick={submit}>
            Find the words
          </button>
          <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ ↵' : 'Ctrl ↵'}</kbd>
        </div>
      )}
    </div>
  )
}
