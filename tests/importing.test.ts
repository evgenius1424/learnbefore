import { expect, test } from 'vite-plus/test'
import { chapters, subtitles } from '../src/books/importing'

const paragraph = (word: string) => Array.from({ length: 320 }, () => word).join(' ')

test('splits text at chapter headings', () => {
  const text = `Preface\n\nCHAPTER I\n${paragraph('one')}\n\nChapter II.\n${paragraph('two')}`
  expect(chapters(text).map((c) => c.name)).toEqual(['CHAPTER I', 'Chapter II'])
})

test('splits long text without headings into parts', () => {
  expect(chapters(Array.from({ length: 9000 }, () => 'word').join(' ')).map((c) => c.name)).toEqual(['part 1', 'part 2', 'part 3'])
})

test('keeps short text whole', () => {
  expect(chapters('A short page of text.')).toEqual([{ name: 'the text', text: 'A short page of text.' }])
})

test('reads only the spoken lines of subtitles', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,000\n<i>Hello</i> there\n\n2\n00:00:03,000 --> 00:00:04,000\nGeneral Kenobi'
  expect(subtitles(srt)).toBe('Hello there General Kenobi')
})
