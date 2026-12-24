import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Welcome } from '../app/screens/Welcome'
import { languageNames } from '../books/language'
import { BookWords } from './BookWords'
import { Classics } from './Classics'
import type { Classic, ClassicChapter } from './classics'

export const site = 'https://learnbefore.com'

export function welcomeMarkup(): string {
  return renderToStaticMarkup(
    <main>
      <Welcome add={() => {}} />
    </main>,
  )
}

export function classicsPage(books: Classic[], stylesheet: string): string {
  return document({
    path: '/books',
    title: 'Vocabulary lists for classic books, by chapter | Learnbefore',
    description: `The unfamiliar words in ${books.length} classic books in English and German, chapter by chapter, with meanings, pronunciation and sentences from the book.`,
    stylesheet,
    body: <Classics books={books} />,
  })
}

export function bookPage(book: Classic, chapters: ClassicChapter[], stylesheet: string): string {
  const examples = chapters
    .flatMap((chapter) => chapter.words.slice(0, 1))
    .slice(0, 3)
    .map((word) => word.lemma)
  return document({
    path: `/books/${book.slug}`,
    title: `${book.title} vocabulary by chapter | Learnbefore`,
    description: `${languageNames[book.language]} words to learn before you read ${book.title} by ${book.author}: ${examples.join(', ')} and more, with meanings and sentences from the book.`,
    stylesheet,
    body: <BookWords book={book} chapters={chapters} />,
    data: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Classic books', item: `${site}/books` },
        { '@type': 'ListItem', position: 2, name: book.title },
      ],
    },
  })
}

export function sitemap(books: Classic[]): string {
  const paths = ['/', '/books', ...books.map((book) => `/books/${book.slug}`)]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${site}${path}</loc></url>`).join('\n')}
</urlset>
`
}

interface Document {
  path: string
  title: string
  description: string
  stylesheet: string
  body: ReactNode
  data?: object
}

function document({ path, title, description, stylesheet, body, data }: Document): string {
  return `<!doctype html>${renderToStaticMarkup(
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#111517" />
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={site + path} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Learnbefore" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={site + path} />
        <meta property="og:image" content={`${site}/og.png`} />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="stylesheet" href={stylesheet} />
        {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll('<', String.raw`\u003c`) }} />}
      </head>
      <body>{body}</body>
    </html>,
  )}`
}
