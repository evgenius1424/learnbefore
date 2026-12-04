#!/bin/sh
set -eu

ios="${1:-${LEARNBEFORE_IOS:?pass the path to the learnbefore-ios checkout}}"
root="$(cd "$(dirname "$0")/.." && pwd)"

cp "$ios/Learnbefore/Resources/Lexicon/lexicon-en.sqlite" "$ios/Learnbefore/Resources/Words/stopwords-en.txt" "$ios/Learnbefore/Resources/Words/pronunciations-en.txt" "$root/public/"
cp "$ios/Learnbefore/Resources/Licenses/"*.txt "$root/public/licenses/"
cp "$ios/scripts/eval/excerpts/"*.txt "$root/parity/excerpts/"
"$root/parity/swift/golden.sh" "$ios"
