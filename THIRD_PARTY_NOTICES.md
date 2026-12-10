# Third-party notices

Learnbefore is built on open data, fonts and libraries. Thank you to their authors. The full licence texts for the data and fonts are in [`public/licenses`](public/licenses) and [`public/fonts`](public/fonts).

## Data

| File                                                                                  | Source                                                                                                                                                                                                          | Licence                                                                                                                              |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `public/lexicon-en.sqlite`: frequency ranks                                           | Derived from [wordfreq](https://github.com/rspeer/wordfreq) 3.1.1 by Robyn Speer                                                                                                                                | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The derived ranks are shared under the same licence.                |
| `public/lexicon-en.sqlite`: phrase headwords                                          | [Princeton WordNet 3.0](https://wordnet.princeton.edu)                                                                                                                                                          | [WordNet 3.0 licence](public/licenses/WordNet-3.0.txt). Definitions and examples are written independently, not copied from WordNet. |
| `public/pronunciations-en.txt`                                                        | Derived from [ipa-dict](https://github.com/open-dict-data/ipa-dict) by dohliam, based on the [CMU Pronouncing Dictionary](http://www.speech.cs.cmu.edu/cgi-bin/cmudict), © 1993–2015 Carnegie Mellon University | [MIT](public/licenses/ipa-dict.txt) and [BSD-style](public/licenses/CMU-Pronouncing-Dictionary.txt)                                  |
| `public/lexicon-de.sqlite`: headwords, forms, genders; `public/pronunciations-de.txt` | Derived from [Wiktionary](https://de.wiktionary.org) through [Kaikki.org](https://kaikki.org)                                                                                                                   | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Definitions and examples are written independently.                 |
| `public/lexicon-de.sqlite`: frequency ranks; `public/frequency-de.txt`                | Derived from [wordfreq](https://github.com/rspeer/wordfreq) 3.1.1 by Robyn Speer                                                                                                                                | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)                                                                      |
| `parity/*/excerpts`, `tests/books`                                                    | Public-domain novels from [Project Gutenberg](https://www.gutenberg.org)                                                                                                                                        | Public domain                                                                                                                        |

## Fonts

| Font                                                                   | Licence                                                            |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [Inter](https://rsms.me/inter/) by Rasmus Andersson                    | [SIL Open Font License 1.1](public/fonts/Inter-LICENSE.txt)        |
| [Source Serif 4](https://github.com/adobe-fonts/source-serif) by Adobe | [SIL Open Font License 1.1](public/fonts/SourceSerif4-LICENSE.txt) |

## Libraries bundled into the app

| Library                                                              | Licence    |
| -------------------------------------------------------------------- | ---------- |
| [React](https://react.dev)                                           | MIT        |
| [ui-sdk](https://www.npmjs.com/package/@ui-sdk/react)                | Apache-2.0 |
| [wink-nlp](https://winkjs.org/wink-nlp/) and wink-eng-lite-web-model | MIT        |
| [sql.js](https://sql.js.org)                                         | MIT        |
| [PDF.js](https://mozilla.github.io/pdf.js/)                          | Apache-2.0 |
| [fflate](https://github.com/101arrowz/fflate)                        | MIT        |
| [Lucide](https://lucide.dev)                                         | ISC        |
| class-variance-authority                                             | Apache-2.0 |
| cn, tw-animate-css, Tailwind CSS                                     | MIT        |

The opt-in reading-level experiment vendors [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) at commit `476bd84cf60d344ce76c76625bfde2ece43bfe4b`, under the [MIT licence](public/licenses/Liquid-Glass-UI.txt).
