import Foundation
import NaturalLanguage

nonisolated(unsafe) var harnessLimit = 15
let bookLimit = 50

enum BookLanguage: String, Sendable {
    case english = "en"
    case spanish = "es"
    case french = "fr"
    case german = "de"

    var naturalLanguage: NLLanguage { NLLanguage(rawValue) }
}

enum ComfortLevel: String, Sendable, CaseIterable {
    case gettingBy
    case comfortable
    case almostFluent
}

struct ReaderProfile {
    let bookLanguage: BookLanguage
    let comfortLevel: ComfortLevel
}

enum SenseChecker {
    static let sentencesPerWord = 3
}

struct SessionWord: Sendable, Hashable {
    let lemma: String
    let surfaceForm: String
    let pageIndex: Int
    let sense: WordSense?
    var senses: [WordSense] = []
    var sentences: [String] = []
}

struct WordSense: Sendable, Hashable {
    let lemma: String
    let partOfSpeech: PartOfSpeech
    let gloss: String
    let meaning: String
    var example: String? = nil
    var core: String? = nil
}

enum PartOfSpeech: String {
    case noun
    case verb
    case adjective
    case adverb
    case other
}

struct Dump: Encodable {
    struct Token: Encodable {
        let surface: String
        let lemma: String?
        let pos: String?
        let tag: String?
        let name: Bool
        let sentence: Int
    }

    struct Pick: Encodable {
        let lemma: String
        let surface: String
        let senses: [String]
        let sentences: Int
    }

    let sentences: [String]
    let tokens: [Token]
    let picks: [String: [String: [Pick]]]
}

func pos(_ tag: NLTag?) -> String? {
    switch tag {
    case .noun: "noun"
    case .verb: "verb"
    case .adjective: "adjective"
    case .adverb: "adverb"
    default: nil
    }
}

func pick(_ word: SessionWord) -> Dump.Pick {
    let senses = word.sense.map { [$0.gloss] } ?? word.senses.map(\.gloss)
    return Dump.Pick(lemma: word.lemma, surface: word.surfaceForm, senses: senses, sentences: word.sentences.count)
}

let arguments = CommandLine.arguments.dropFirst()
let lexicon = try Lexicon(path: arguments.first!)
let stopWords = Set(try String(contentsOfFile: Array(arguments)[1], encoding: .utf8).split(whereSeparator: \.isNewline).map { $0.trimmingCharacters(in: .whitespaces).lowercased() })
let wordList = WordList(rankedWords: [], stopWords: stopWords)
let output = URL(fileURLWithPath: Array(arguments)[3])

for path in try FileManager.default.contentsOfDirectory(atPath: Array(arguments)[2]).filter({ $0.hasSuffix(".txt") }).sorted() {
    let text = try String(contentsOfFile: Array(arguments)[2] + "/" + path, encoding: .utf8)
    let page = PageText(index: 0, text: text, language: .english)
    let tokens = PageTokens.tokens(in: [page], language: .english)
    var picks: [String: [String: [Dump.Pick]]] = [:]
    for level in ComfortLevel.allCases {
        var picker = LexiconPicker(lexicon: lexicon, wordList: wordList, language: .english, level: level)
        harnessLimit = 15
        let limited = picker.pick(in: [page]).map(pick)
        harnessLimit = 10_000
        let all = picker.pick(in: [page]).map(pick)
        picker.prefersPlainWords = true
        let book = picker.pick(in: [page], limit: bookLimit).map(pick)
        picks[level.rawValue] = ["limited": limited, "all": all, "book": book]
    }
    let dump = Dump(
        sentences: page.sentences,
        tokens: tokens.map { Dump.Token(surface: $0.surface, lemma: $0.taggedLemma, pos: pos($0.lexicalClass), tag: $0.lexicalClass?.rawValue, name: $0.isName, sentence: $0.sentenceIndex) },
        picks: picks
    )
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
    try encoder.encode(dump).write(to: output.appendingPathComponent(path.replacingOccurrences(of: ".txt", with: ".json")))
    print(path)
}
