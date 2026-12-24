# learnbefore

[![CI](https://github.com/evgenius1424/learnbefore/actions/workflows/ci.yml/badge.svg)](https://github.com/evgenius1424/learnbefore/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-ede6d6.svg)](LICENSE)

**Learn the words before you read them.** Add a book, and Learnbefore picks the words in each chapter that are worth learning at your level. Spend a few minutes on the cards, then enjoy the chapter without reaching for a dictionary.

[learnbefore.com](https://learnbefore.com) is the web app. There is also a Learnbefore iPhone app, where you photograph a few pages of a paper book instead.

![A book in Learnbefore, with the words to learn before each chapter](docs/book.png)

## Features

- **Words per chapter.** Each chapter gets its own deck, without the words of the chapters before it. You can also learn the whole book at once.
- **Your level.** Three comfort levels, from "I get by" to "almost fluent".
- **Known words stay known.** Tap a word you already know and it never comes up again, in this book or the next.
- **Cards** with the meaning that fits, pronunciation, IPA and an example sentence.
- **Search** across your books and words with ⌘K.
- **Fast and offline.** The app loads in under 100 ms on a repeat visit and works without a connection.

![A word card](docs/card.png)

## Formats

EPUB, PDF, Kindle (MOBI, AZW3, PRC), FB2, Word (DOCX), OpenDocument (ODT), RTF, HTML, plain text and Markdown, SRT and VTT subtitles, any of these in a ZIP, and Apple Books folders. You can also paste text.

Files are recognised by their contents, not their extension. Chapters come from the table of contents, PDF bookmarks or headings, then from "Chapter …" lines, and otherwise the text is split into 4,000-word parts. Front matter such as the copyright page is skipped. Books protected with DRM can't be read.

## Classic books

[learnbefore.com/books](https://learnbefore.com/books) lists the words worth learning in well-known public-domain books, chapter by chapter. The build turns `classics/*.json` into plain HTML pages, and also writes `sitemap.xml` and the text of the welcome screen into `index.html`, so search engines can read them without running the app.

To add a book, put it in `classics/books.json` and run `npm run classics <slug>`. The script downloads the ebook from Project Gutenberg, reads it in Chrome and picks words with the app's own picker. English words are kept only when WordNet gives them a single meaning, so the meaning on the page fits the sentence. Words that still read wrongly go in `classics/leave-out.json`.

## Privacy

Everything happens in your browser. The text of your books, your words and your progress stay on your device, in IndexedDB and local storage. The app downloads its dictionary once. Sync is optional: if you sign in (Apple or email) in Settings, your words and your books' titles and word lists sync with your other devices through Supabase. Book text never leaves the device. There are no ads, analytics or tracking.

## How words are picked

Books can be in English, German or Russian; the app tells which from the text. For English, a web worker splits the text into sentences and tagged words with [wink-nlp](https://winkjs.org/wink-nlp/). German needs no tagger: nouns are known by their capital letter, words are found through every form the lexicon lists, a verb split from its particle (fing … an) is read as one word, and an unknown compound teaches its last part only when that part is worth a card (Taufgelübde → Gelübde). Every word is then scored against a curated lexicon (English: about 30,000 entries and 35,000 senses; German: about 13,000 entries with simple German meanings and the article of each noun), read straight from SQLite with [sql.js](https://sql.js.org). Each sense has a CEFR level and a learning value. Words that are too basic for your level, that you already know, or that are mostly used in a plainer sense are left out. Separable phrases are matched with up to three words in between.

The picker is a TypeScript port of the one in the Learnbefore iPhone app, and the two must agree. `parity/en/golden` and `parity/de/golden` hold the iPhone app's picks for 20 English and 14 German public-domain excerpts at all three levels, recorded by compiling its Swift picker. The tests require the web picker to return exactly the same words, surface forms and senses from the same tokens, and most of the same words from raw text with the browser tokenizer (currently 96.5% for English and 95.2% for German).

The dictionary is maintained with the iPhone app. Its source is private, so `npm run sync-ios` and `npm run golden` need a local checkout of it.

## Development

Requires Node.js 24. The toolchain is [Vite+](https://viteplus.dev): Vite with Rolldown, Vitest, Oxlint with type-aware rules, Oxfmt and type checking through tsrs.

```sh
npm install
npm run dev
```

| Command                   | What it does                                                                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Development server at http://localhost:5173                                                                                                                                                             |
| `npm run check`           | Format, lint and type check                                                                                                                                                                             |
| `npm run fix`             | Format and apply lint fixes                                                                                                                                                                             |
| `npm test`                | Picker parity, tokenizer agreement, inflections and every book format                                                                                                                                   |
| `npm run build`           | Production build in `dist/`                                                                                                                                                                             |
| `npm run perf`            | Build and measure loading, adding a book, taps and navigation in Chrome. Add `--slow` for a 4× slower CPU and a 10 Mbit network, `--book=<file>` for a real book, `--many=<n>` to add more books first. |
| `npm run classics`        | Pick the words for the classic book pages again. Set `CHROME_PATH` to use a browser other than Chrome                                                                                                   |
| `npm run sync-ios <path>` | Copy the dictionary from the iPhone app and record new parity goldens                                                                                                                                   |

To check staged files before every commit, run `npx vp hooks enable` once.

### Project layout

GLOSSARY.md names every concept once; use its names in code.

```
src/
  app/          React screens, styles and the service worker registration
  books/        Book formats, chapter splitting, adding a book and IndexedDB storage
  pages/        The pages for classic books, written as HTML by the build
  picker/       Lexicon, word picker, tokenizer and the worker that runs them
  sync/         Optional account and sync
  words/        Your words and reviews
  components/   ui-sdk components generated by shadcn
classics/       Classic books and the words picked from them
public/         Dictionary, fonts, licences and the service worker
parity/         Excerpts, iPhone app goldens and the Swift harness that records them
tests/          Unit tests and the same three public-domain chapters in every format
scripts/        Sync, parity, performance and page scripts
```

## Deployment

The app is a static site. `npm run build` writes `dist/`, and [learnbefore.com](https://learnbefore.com) serves it from Vercel. `vercel.json` sets long cache lifetimes for hashed assets and fonts. `public/sw.js` caches the app, fonts and dictionary so repeat visits are instant and the app works offline. Bump its `version` when its caching rules change.

## License

The code is available under the [MIT License](LICENSE). The word data, fonts and libraries keep their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Learnbefore™ is a trademark; see [TRADEMARKS.md](TRADEMARKS.md). To report a security issue, see [SECURITY.md](SECURITY.md).
