import { useEffect, useState } from 'react'
import { Textarea } from '@ui-sdk/react/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { acceptedFiles, readFile, readFolder, readPasted, type BookText } from '../../books/importing'
import { detectLanguage, languageNames } from '../../books/language'
import { saveText } from '../../books/library'
import type { Book } from '../../books/model'
import { pickChapters, warmPicker } from '../../books/picking'
import type { Language } from '../../picker/lexicon'
import type { Level } from '../../picker/picker'
import { UploadIcon } from '../parts'
import type { Levels } from '../settings'

export default function AddBook({
  levels,
  languages,
  lastLanguage,
  setLevel,
  known,
  added,
}: {
  levels: Levels
  languages: Language[]
  lastLanguage: Language
  setLevel: (language: Language, level: Level) => void
  known: (language: Language) => string[]
  added: (book: Book) => Promise<void>
}) {
  const [pasted, setPasted] = useState('')
  const [reading, setReading] = useState<{ text: BookText; ready: Set<number> }>()
  const [asking, setAsking] = useState<{ language: Language; answer: (level: Level) => void }>()
  const [problem, setProblem] = useState('')
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    warmPicker().catch(() => {})
  }, [])

  const start = async (load: () => Promise<BookText>) => {
    setProblem('')
    try {
      const text = await load()
      if (text.chapters.length === 0) throw new Error('No text found')
      const detected = detectLanguage(text)
      if (detected === 'other') throw new Error('Learnbefore reads English and German for now')
      const language = detected ?? lastLanguage
      const level = levels[language] ?? (language === 'en' ? 'comfortable' : await new Promise<Level>((answer) => setAsking({ language, answer })))
      setAsking(undefined)
      if (!levels[language] && language !== 'en') setLevel(language, level)
      setReading({ text, ready: new Set() })
      const chapters = await pickChapters(text, language, level, known(language), (index) =>
        setReading((current) => current && { ...current, ready: new Set(current.ready).add(index) }),
      )
      if (chapters.length === 0) throw new Error('No words worth learning here')
      const id = crypto.randomUUID()
      await saveText(id, text)
      await added({ id, title: text.title, language, level, added: Date.now(), chapters })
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

  if (asking) {
    return (
      <div className="narrow form">
        <h1 className="title">How comfortable are you reading {languageNames[asking.language]}?</h1>
        <div className="level-choices">
          {levelChoices.map((item) => (
            <button key={item.value} className="choice" onClick={() => asking.answer(item.value as Level)}>
              <span>{item.label}</span>
              <span className="muted">{item.hint}</span>
            </button>
          ))}
        </div>
      </div>
    )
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
      {languages.map((language) => (
        <div className="field" key={language}>
          <span>How comfortable are you reading {languageNames[language]}?</span>
          <Select items={levelChoices} value={levels[language] ?? 'comfortable'} onValueChange={(value) => value && setLevel(language, value as Level)}>
            <SelectTrigger className="level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-2xl p-1.5">
              {levelChoices.map((item) => (
                <SelectItem key={item.value} value={item.value} className="py-2.5 pl-3 text-base">
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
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

const levelChoices = [
  { value: 'gettingBy', label: 'I get by', hint: 'I often meet words I don’t know' },
  { value: 'comfortable', label: 'I’m comfortable', hint: 'Only less common words slow me down' },
  { value: 'almostFluent', label: 'Almost fluent', hint: 'Just the rare and literary ones' },
]
