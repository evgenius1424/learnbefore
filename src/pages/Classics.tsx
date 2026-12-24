import { languageNames } from '../books/language'
import type { Language } from '../picker/lexicon'
import type { Classic } from './classics'
import { Page } from './Page'

export function Classics({ books }: { books: Classic[] }) {
  return (
    <Page>
      <h1>Words to learn before you read a classic</h1>
      <p className="lede">
        Choose a book to see the unfamiliar words in each chapter, with their meaning, their sound and the sentence where you will meet them.
      </p>
      {languages.map((language) => (
        <section key={language}>
          <h2>In {languageNames[language]}</h2>
          <ul className="books">
            {books
              .filter((book) => book.language === language)
              .map((book) => (
                <li key={book.slug}>
                  <a href={`/books/${book.slug}`} lang={language}>
                    {book.title}
                  </a>
                  <span>{book.author}</span>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </Page>
  )
}

const languages: Language[] = ['en', 'de']
