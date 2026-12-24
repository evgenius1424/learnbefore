import type { ReactNode } from 'react'
import { readable } from '../app/parts'
import { languageNames } from '../books/language'
import { wordTotal, type Classic, type ClassicChapter, type ClassicWord } from './classics'
import { Page } from './Page'

export function BookWords({ book, chapters }: { book: Classic; chapters: ClassicChapter[] }) {
  const ebook = `https://www.gutenberg.org/ebooks/${book.gutenberg}`
  return (
    <Page>
      <nav className="trail" aria-label="Breadcrumb">
        <a href="/books">Classic books</a>
      </nav>
      <h1>
        Words to learn before you read <cite lang={book.language}>{book.title}</cite>
      </h1>
      <p className="lede">
        {book.about} These are {wordTotal(chapters)} {languageNames[book.language]} words from {book.author}’s book, in the order you will meet them.
      </p>
      <div className="actions">
        <a className="primary" href="/">
          Add your own book
        </a>
        <a href={ebook}>Free ebook at Project Gutenberg</a>
      </div>
      {chapters.length > 1 && (
        <nav className="chapters" aria-label="Chapters">
          {chapters.map((chapter, index) => (
            <a key={chapter.name + index} href={`#${chapterId(index)}`}>
              {chapter.name}
            </a>
          ))}
        </nav>
      )}
      {chapters.map((chapter, index) => (
        <section key={chapter.name + index} id={chapterId(index)}>
          <h2>{chapter.name}</h2>
          <dl>
            {chapter.words.map((word) => (
              <div key={word.lemma}>
                <dt>
                  <span lang={book.language}>
                    {word.article && <span className="article">{word.article} </span>}
                    {word.lemma}
                  </span>
                  {word.ipa && <span className="ipa">/{readable(word.ipa)}/</span>}
                </dt>
                <dd lang={book.language}>{word.meaning}</dd>
                <dd className="sentence" lang={book.language}>
                  {underlined(word)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Page>
  )
}

function chapterId(index: number): string {
  return `chapter-${index + 1}`
}

function underlined({ sentence, surface }: ClassicWord): ReactNode {
  const at = sentence.indexOf(surface)
  return (
    <>
      {sentence.slice(0, at)}
      <u>{surface}</u>
      {sentence.slice(at + surface.length)}
    </>
  )
}
