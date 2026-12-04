# learnbefore for the web

Add a book, get the words worth learning before each chapter, learn them on cards, then read.

Everything runs in the browser. The book never leaves the device: the lexicon downloads once and a worker picks the words.

```sh
npm install
npm run dev
npm run check   # format, lint and type check (Vite+: Oxfmt, Oxlint, tsrs)
npm test
```

## Same words as the iPhone app

The iOS repo is the source of truth. `public/` holds untouched copies of its `lexicon-en.sqlite`, stopwords and pronunciations, which the browser reads directly with sql.js, and `src/picker` is a port of its `LexiconPicker`. The web shows every word above the threshold instead of stopping at 15, and picks each chapter without the words of the chapters before it.

- `npm run sync-ios <path to learnbefore-ios>` (or set `LEARNBEFORE_IOS`) copies those files from the iOS repo and regenerates `parity/golden` by running the real Swift picker on the eval excerpts.
- `npm test` checks that the TypeScript picker returns exactly the iOS picks, given the tokens Apple's NLTagger produced, and that with the browser tokenizer (wink-nlp) it still agrees on more than 95% of picks.

Without Apple Intelligence to choose between meanings, the web uses the likeliest meaning, as iOS does on devices without it.

## Performance

`npm run perf` builds the app and drives it in Chrome: cold load, adding a 20-chapter book, tapping words known, moving between screens, a repeat visit and offline. Add `--slow` for a 4× slower CPU and a 10 Mbit network, `--book=<file>` to time a real book, and `--many=<n>` to add n more books first.
