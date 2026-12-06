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

test('splits a huge chapter into parts of about 4,000 words', () => {
  const text = `Chapter 1\n${paragraph('one')}\n\nChapter 2\n${Array.from({ length: 13000 }, () => 'two').join(' ')}`
  const found = chapters(text)
  expect(found.map((c) => c.name)).toEqual(['Chapter 1', 'Chapter 2, part 1', 'Chapter 2, part 2', 'Chapter 2, part 3'])
  expect(found.slice(1).map((c) => c.text.split(' ').length)).toEqual([4334, 4334, 4332])
})

test('keeps short text whole', () => {
  expect(chapters('A short page of text.')).toEqual([{ name: 'the text', text: 'A short page of text.' }])
})

test('reads only the spoken lines of subtitles', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,000\n<i>Hello</i> there\n\n2\n00:00:03,000 --> 00:00:04,000\nGeneral Kenobi'
  expect(subtitles(srt)).toBe('Hello there General Kenobi')
})
