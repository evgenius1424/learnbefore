#!/bin/sh
set -eu

ios="${1:-${LEARNBEFORE_IOS:?pass the path to the learnbefore-ios checkout}}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(dirname "$(dirname "$here")")"
build="$(mktemp -d)"
trap 'rm -rf "$build"' EXIT

for file in Lexicon/Lexicon.swift Lexicon/LexiconPicker.swift Words/Inflections.swift Words/PageTokens.swift Words/WordList.swift Words/RussianSpelling.swift Reading/PageText.swift Reading/TextLanguage.swift; do
  cp "$ios/Learnbefore/$file" "$build/"
done
sed -i '' 's/static let maximumWords = 15/static var maximumWords: Int { harnessLimit }/' "$build/LexiconPicker.swift"
cp "$here/Harness.swift" "$build/main.swift"

swiftc -O -enable-bare-slash-regex -swift-version 6 -o "$build/golden" "$build"/*.swift
for language in en de ru; do
  mkdir -p "$root/parity/$language/golden"
  "$build/golden" "$language" "$root/public" "$root/parity/$language/excerpts" "$root/parity/$language/golden"
  git -C "$ios" rev-parse HEAD > "$root/parity/$language/golden/IOS_COMMIT"
done
