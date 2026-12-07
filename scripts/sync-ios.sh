#!/bin/sh
set -eu

ios="${1:-${LEARNBEFORE_IOS:?pass the path to the learnbefore-ios checkout}}"
root="$(cd "$(dirname "$0")/.." && pwd)"
words="$ios/Learnbefore/Resources/Words"

for language in en de; do
  cp "$ios/Learnbefore/Resources/Lexicon/lexicon-$language.sqlite" "$words/stopwords-$language.txt" "$words/pronunciations-$language.txt" "$root/public/"
done
cp "$words/frequency-de.txt" "$root/public/"
cp "$ios/Learnbefore/Resources/Licenses/"*.txt "$root/public/licenses/"
cp "$ios/scripts/eval/excerpts/"*.txt "$root/parity/en/excerpts/"
cp "$ios/scripts/eval/de/excerpts/"*.txt "$root/parity/de/excerpts/"
"$root/parity/swift/golden.sh" "$ios"
