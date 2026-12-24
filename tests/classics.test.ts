import { readFileSync } from 'node:fs'
import { expect, test } from 'vite-plus/test'
import { chapterNames, wholeChapters } from '../src/pages/chapters'
import type { Classic, ClassicChapter } from '../src/pages/classics'
import { bookPage, sitemap } from '../src/pages/render'

const books = JSON.parse(readFileSync('classics/books.json', 'utf8')) as Classic[]

test('names chapters the way readers search for them', () => {
  expect(chapterNames(['Preface', 'CHAPTER I. THE PERIOD', 'CHAPTER II', 'CHAPTER I. IN SECRET'])).toEqual([
    'Preface',
    'Book 1, chapter 1: The Period',
    'Book 1, chapter 2',
    'Book 2, chapter 1: In Secret',
  ])
  expect(chapterNames(['Letter 1', 'Letter 2', 'Chapter 1'])).toEqual(['Letter 1', 'Letter 2', 'Chapter 1'])
  expect(chapterNames(['CHAPTER I', 'CHAPTER I'], { continuous: true })).toEqual(['Chapter 1', 'Chapter 2'])
  expect(chapterNames(['CHAPTER THIRTY-FOUR FRIEND', 'I. A SCANDAL IN BOHEMIA'], { unit: 'Story' })).toEqual([
    'Chapter 34: Friend',
    'Story 1: A Scandal in Bohemia',
  ])
})

test('joins split chapters and drops the Project Gutenberg text', () => {
  const words = 'word '.repeat(250)
  const chapters = wholeChapters([
    { name: 'CHAPTER I, part 1', text: `Header *** START OF THE PROJECT GUTENBERG EBOOK X *** CHAPTER I ${words}` },
    { name: 'CHAPTER I, part 2', text: `end ${words} *** END OF THE PROJECT GUTENBERG EBOOK X ***` },
    { name: 'THE FULL PROJECT GUTENBERG LICENSE', text: words },
  ])
  expect(chapters).toHaveLength(1)
  expect(chapters[0].name).toBe('Chapter 1')
  expect(chapters[0].text).not.toMatch(/gutenberg|chapter/i)
})

test.each(books)('$title has a page with every word in its sentence', (book) => {
  const chapters = JSON.parse(readFileSync(`classics/${book.slug}.json`, 'utf8')) as ClassicChapter[]
  const words = chapters.flatMap((chapter) => chapter.words)
  expect(new Set(words.map((word) => word.lemma)).size).toBe(words.length)
  for (const word of words) expect(word.sentence).toContain(word.surface)
  const page = bookPage(book, chapters, '/pages.css')
  expect(page).toContain(`<link rel="canonical" href="https://learnbefore.com/books/${book.slug}"/>`)
  expect(page.match(/<h1>/g)).toHaveLength(1)
  expect(sitemap(books)).toContain(`https://learnbefore.com/books/${book.slug}<`)
})
