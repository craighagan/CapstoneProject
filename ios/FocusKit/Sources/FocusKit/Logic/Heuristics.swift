import Foundation

/// Suggestions worked out from the student's pasted text with no AI (HEUR1). A Swift port of the web
/// app's `js/logic/heuristics.js`, written and tested here with this app's own cases.
///
/// Rules:
/// - These functions sort, copy and count the student's own words. They never write subject content.
/// - They fail closed: when unsure they return nil or an empty list and the app does what it did.
/// - Requirement lines are always exact pieces of the text they were given, never rewritten or cut.
/// - Digits are ASCII only, so a non-ASCII digit never becomes a number.
public enum Heuristics {
  /// The most text read. The paste screen already cuts at 6,000; this keeps any input fast.
  static let maxText = 20_000
  static let maxLine = 200
  public static let maxRequirements = 6
  static let maxRange = 200
  /// The largest question number read. Anything bigger is not a homework range, and it keeps every
  /// sum below safe.
  static let maxNumber = 100_000
  public static let defaultChunks = 5

  static func capped(_ text: String) -> String {
    text.utf16.count > maxText ? Text.cut(text, to: maxText) : text
  }

  static func regex(_ pattern: String) -> NSRegularExpression {
    // The patterns below are fixed in this file; a bad one is a bug found by the first test.
    // swiftlint:disable:next force_try
    try! NSRegularExpression(pattern: pattern, options: [.caseInsensitive])
  }

  private static func matches(_ expression: NSRegularExpression, in text: String) -> Bool {
    expression.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) != nil
  }

  // MARK: Kind of work

  private static let kindPatterns: [(kind: String, patterns: [NSRegularExpression])] = [
    (
      "essay",
      [
        #"\bessays?\b"#, #"\bthesis\b"#, #"\bparagraphs?\b"#, #"\bpersuasive\b"#,
        #"\breflection\b"#, #"\bresponse paper\b"#,
      ].map(regex)
    ),
    (
      "reading",
      [
        #"\bread(?:ing)?\b[^.\n]{0,40}\b(?:chapters?|pages?|section|article|story|book|novel|poem|passage)\b"#,
        #"\b(?:novel|article)\b"#,
        #"\bpages?\s+[0-9]+\s*(?:-|–|to)\s*[0-9]+"#,
        #"\breading (?:assignment|response|log)\b"#,
      ].map(regex)
    ),
    (
      "problem-set",
      [
        #"\bproblem set\b"#, #"\b(?:problems?|exercises?)\s*#?[0-9]+"#, #"\bworksheet\b"#,
        #"\b(?:solve|calculate|simplify|factor)\b"#, #"\bequations?\b"#,
      ].map(regex)
    ),
    (
      "project",
      [
        #"\bprojects?\b"#, #"\b(?:poster|diorama|prototype|presentation)\b"#, #"\bslides?\b"#,
        #"\bgroup\b"#,
      ].map(regex)
    ),
    (
      "test-prep",
      [
        #"\b(?:tests?|quiz(?:zes)?|exams?|midterm)\b"#, #"\bstudy (?:for|guide)\b"#,
        #"\breview for\b"#,
      ].map(regex)
    ),
  ]

  /// The kind id the text clearly points at, or nil. One kind needs strictly more hits than every
  /// other; a tie or no hit gives nil.
  public static func suggestKind(_ raw: String) -> String? {
    let text = capped(raw)
    var best: String?
    var bestHits = 0
    var tie = false
    for entry in kindPatterns {
      let hits = entry.patterns.filter { matches($0, in: text) }.count
      if hits > bestHits {
        best = entry.kind
        bestHits = hits
        tie = false
      } else if hits == bestHits && hits > 0 {
        tie = true
      }
    }
    return bestHits > 0 && !tie ? best : nil
  }

  // MARK: Requirement lines

  private static let cue = regex(
    #"\b(?:must|should|needs? to|required|requirements?|include|includes|including|at least|at most|no more than|minimum|maximum|cite|citations?|sources?|due|show your work|double[- ]spaced|single[- ]spaced|MLA|APA)\b"#
  )
  private static let numberAndUnit = regex(
    #"\b[0-9]+(?:\s*(?:-|–|to)\s*[0-9]+)?[\s-]*(?:paragraphs?|pages?|words?|sources?|problems?|questions?|sentences?|slides?|minutes?|examples?|quotes?|references?)\b"#
  )
  private static let ownNote = regex(#"^i\b"#)
  static let listMarker = try! NSRegularExpression(
    pattern: #"^\s*(?:[0-9]+[.)]|[-*•])\s+(.+?)\s*$"#)
  private static let sentenceEnd = try! NSRegularExpression(
    pattern: #"[.!?]\s+(?=[A-Z0-9"“(])"#)

  /// Cuts a line into sentences at ". " "! " "? " when a capital, digit, quote or bracket follows.
  static func sentences(of line: String) -> [String] {
    let ns = line as NSString
    var parts: [String] = []
    var start = 0
    for match in sentenceEnd.matches(in: line, range: NSRange(location: 0, length: ns.length)) {
      parts.append(
        ns.substring(with: NSRange(location: start, length: match.range.location + 1 - start)))
      start = match.range.location + match.range.length
    }
    parts.append(ns.substring(from: start))
    return parts
  }

  /// Up to six lines that say what the finished work must have or do, copied exactly from the text.
  /// A line that is too long is skipped, never cut. The student's own one-line note ("i need to
  /// build an app") is not an assignment asking for something.
  public static func findRequirements(_ raw: String) -> [String] {
    var found: [String] = []
    let whole = Text.trimmed(capped(raw))
    for rawLine in capped(raw).components(separatedBy: .newlines) {
      var line = Text.trimmed(rawLine)
      let ns = rawLine as NSString
      if let marker = listMarker.firstMatch(
        in: rawLine, range: NSRange(location: 0, length: ns.length)),
        marker.numberOfRanges > 1, marker.range(at: 1).location != NSNotFound
      {
        line = ns.substring(with: marker.range(at: 1))
      }
      for sentence in sentences(of: line) {
        let piece = Text.trimmed(sentence)
        if piece.isEmpty || piece.utf16.count > maxLine || found.contains(piece) { continue }
        if piece == whole, matches(ownNote, in: piece) { continue }
        if matches(cue, in: piece) || matches(numberAndUnit, in: piece) { found.append(piece) }
      }
    }
    return Array(found.prefix(maxRequirements))
  }

  // MARK: The main thing

  /// Words a task sentence may start with. A first sentence that starts with one is "the main
  /// thing". Anything else gives nothing.
  private static let taskWords: Set<String> = [
    "write", "read", "create", "make", "solve", "complete", "answer", "study", "prepare", "design",
    "build", "research", "analyze", "analyse", "compose", "draw", "finish", "review", "summarize",
    "summarise", "describe", "explain", "compare", "list", "find", "choose", "do", "present",
    "interview", "practice", "memorize", "memorise", "watch", "calculate", "label", "plan",
    "outline", "identify", "define", "discuss", "revise", "edit", "translate", "annotate", "graph",
  ]

  private static let abbreviations: Set<String> = [
    "ch", "pg", "pp", "p", "vs", "mr", "mrs", "ms", "dr", "st", "no", "etc", "ex", "fig", "vol",
    "eg", "ie", "inc", "approx", "ave", "jr", "sr",
  ]

  /// The first sentence of the text when it starts with a task word, copied exactly, or nil. One
  /// short line, never rewritten. Nil too when it is the whole assignment, because it would only
  /// repeat what was typed. The website's coreTask is the same (cases/assignment-lines.json).
  public static func coreTask(_ raw: String) -> String? {
    let text = Text.trimmed(capped(raw))
    guard
      let firstLine = text.components(separatedBy: .newlines).map({ Text.trimmed($0) }).first(
        where: { !$0.isEmpty })
    else { return nil }
    let first = Text.trimmed(sentences(of: firstLine).first ?? "")
    guard !first.isEmpty, first != text, first.utf16.count <= maxLine else { return nil }
    let word = first.split(whereSeparator: { $0.isWhitespace }).first.map {
      String($0).lowercased().filter { $0.isLetter }
    }
    guard let word, taskWords.contains(word) else { return nil }
    let words = first.split(whereSeparator: { $0.isWhitespace })
    // "Do not copy from the internet." is a rule, not the main task.
    if word == "do", words.count > 1, words[1].lowercased().hasPrefix("not") { return nil }
    // A first sentence cut at an abbreviation ("Read ch." or "...the U.S.") is not a whole task.
    if let last = words.last {
      let bare = String(last).lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "."))
      if first.hasSuffix("."), abbreviations.contains(bare) || bare.contains(".") { return nil }
    }
    return first
  }

  // MARK: Numbered ranges

  private static let range = regex(
    #"\b(questions?|problems?|exercises?|numbers?|items?)\s*#?([0-9]+)\s*(?:-|–|—|to|through|thru)\s*([0-9]+)\b"#
  )
  private static let oddOrEven = regex(#"\b(?:odd|even)\b"#)

  /// Steps like "Do problems 1 to 2" for one clear range in the text, or nil. `stepCount` is the
  /// most steps wanted; a bad value means five.
  public static func chunkQuestionSteps(_ raw: String, stepCount: Int = defaultChunks) -> [String]?
  {
    let text = capped(raw)
    let ns = text as NSString
    var ranges: [String: (word: String, start: Int, end: Int, odd: Bool)] = [:]
    for match in range.matches(in: text, range: NSRange(location: 0, length: ns.length)) {
      guard let start = Int(ns.substring(with: match.range(at: 2))),
        let end = Int(ns.substring(with: match.range(at: 3)))
      else { return nil }
      guard start >= 0, end >= 0, start <= maxNumber, end <= maxNumber else { return nil }
      // A fixed word, never the matched letters, so odd case folding cannot change what is shown.
      let word =
        ["question", "problem", "exercise", "number", "item"].first {
          ns.substring(with: match.range(at: 1)).lowercased().hasPrefix($0)
        } ?? "item"
      let beforeStart = max(0, match.range.location - 15)
      let before = ns.substring(
        with: NSRange(location: beforeStart, length: match.range.location - beforeStart))
      let afterStart = match.range.location + match.range.length
      let after = ns.substring(
        with: NSRange(location: afterStart, length: min(25, ns.length - afterStart)))
      ranges["\(word):\(start):\(end)"] = (
        word, start, end, matches(oddOrEven, in: before + " " + after)
      )
    }
    guard ranges.count == 1, let only = ranges.values.first else { return nil }
    let total = only.end - only.start + 1
    if only.odd || only.start < 1 || total < 2 || total > maxRange { return nil }
    let wanted = stepCount >= 1 ? stepCount : defaultChunks
    let size = Int((Double(total) / Double(min(wanted, total))).rounded(.up))
    var steps: [String] = []
    var from = only.start
    while from <= only.end {
      let to = min(only.end, from + size - 1)
      steps.append(from == to ? "Do \(only.word) \(from)" : "Do \(only.word)s \(from) to \(to)")
      from += size
    }
    return steps
  }
}
