import Foundation
import NaturalLanguage

nonisolated(unsafe) var harnessLimit = 15
let bookLimit = 50

enum BookLanguage: String, Sendable {
    case english = "en"
    case spanish = "es"
    case french = "fr"
    case german = "de"
    case russian = "ru"

    static let available: Set<BookLanguage> = [.english, .german, .russian]

    var capitalizesNouns: Bool { self == .german }
    var looksUpForms: Bool { self == .german || self == .russian }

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
    var article: String? = nil
    var accent: String? = nil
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
        let endsClause: Bool
        let sentence: Int
    }

    struct Pick: Encodable {
        let lemma: String
        let surface: String
        let senses: [String]
        let sentences: Int
        let article: String?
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
    let article = (word.sense ?? word.senses.first)?.article
    return Dump.Pick(lemma: word.lemma, surface: word.surfaceForm, senses: senses, sentences: word.sentences.count, article: article)
}

func lines(_ path: String) throws -> [String] {
    try String(contentsOfFile: path, encoding: .utf8).split(whereSeparator: \.isNewline).map { $0.trimmingCharacters(in: .whitespaces).lowercased() }.filter { !$0.isEmpty }
}

let arguments = Array(CommandLine.arguments.dropFirst())
let language = BookLanguage(rawValue: arguments[0])!
let resources = arguments[1]
let excerpts = arguments[2]
let output = URL(fileURLWithPath: arguments[3])
let lexicon = try Lexicon(path: "\(resources)/lexicon-\(language.rawValue).sqlite")
let wordList = WordList(rankedWords: language == .german || language == .russian ? try lines("\(resources)/frequency-\(language.rawValue).txt") : [], stopWords: Set(try lines("\(resources)/stopwords-\(language.rawValue).txt")))

for path in try FileManager.default.contentsOfDirectory(atPath: excerpts).filter({ $0.hasSuffix(".txt") }).sorted() {
    let text = try String(contentsOfFile: excerpts + "/" + path, encoding: .utf8)
    let page = PageText(index: 0, text: text, language: language)
    let tokens = PageTokens.tokens(in: [page], language: language)
    var picks: [String: [String: [Dump.Pick]]] = [:]
    for level in ComfortLevel.allCases {
        var picker = LexiconPicker(lexicon: lexicon, wordList: wordList, language: language, level: level)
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
        tokens: tokens.map { Dump.Token(surface: $0.surface, lemma: $0.taggedLemma, pos: pos($0.lexicalClass), tag: $0.lexicalClass?.rawValue, name: $0.isName, endsClause: $0.endsClause, sentence: $0.sentenceIndex) },
        picks: picks
    )
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
    try encoder.encode(dump).write(to: output.appendingPathComponent(path.replacingOccurrences(of: ".txt", with: ".json")))
    print(path)
}
