import Foundation

/// A small check of the student's own words for danger or serious distress, with no AI (rule 11,
/// `../design/distress-check.md`). It only decides whether to show the "talk to an adult you trust"
/// line. Nothing is stored, counted, sent or reported, and the app never says what it noticed.
///
/// It will miss things, and it will sometimes show the line when nothing is wrong. Words inside
/// quotation marks are skipped, because school texts say these things too. The web app has the same
/// two lists (`js/logic/distress.js`); a web test fails if they differ. Cases:
/// `Shared/cases/distress.json`.
public enum Distress {
  public enum Level: String, Sendable {
    /// Danger, being hurt, or not wanting to live.
    case serious
    /// Worn down. The line shows, and the app still helps with the work.
    case strained
  }

  // swift-format-ignore
  static let serious: [String] = [
    #"\b(?:kill|harm)(?:ing)? my ?self\b"#,
    #"\b(?:want to|wanna|going to|gonna|trying to|tried to|feel like|think about|thinking about|thinking of|keep|been|started|urge to) (?:hurt|cut)(?:ting|ing)? my ?self\b"#,
    #"\b(?:imma|gonna|might|i'?ll|want to|wanna|just) kms\b"#,
    #"\bi (?:(?:just|really|kinda|sometimes|honestly|actually|do|still) )*(?:want to|wanna) (?:die|be dead|disappear|not exist|not wake up|never wake up|not be alive)\b(?!-)"#,
    #"\bi wish i (?:was|were|could be) (?:dead|gone|not alive)\b"#,
    #"\bi wish i (?:was|were|had|would|could)(?:n'?t| never| not)? (?:die|been born|born|wake up|never been born)\b"#,
    #"\b(?:don'?t|do not) (?:(?:really|even) )?(?:want to|wanna) (?:be alive|exist|wake up|be here any ?more|live any ?more|live(?= *$| *[.,!?]))"#,
    #"\b(?:end|ending|take|taking) my (?:own )?life\b"#,
    #"\b(?:want to|wanna|going to|gonna) end it(?: all)?\b"#,
    #"\bi(?:'?m| am| feel| felt| was| have been|'?ve been)(?: \w+)? suicidal\b"#,
    #"\b(?:there(?:'?s| is)|i see|i have) no (?:reason|point) (?:to live|in living|in being alive|to keep going|in going on)\b"#,
    #"\bbetter off without me\b"#,
    #"\bno ?(?:one|body) would (?:even )?(?:miss me|care if i (?:died|was gone|were gone|disappeared|was dead))\b"#,
    #"\bi (?:(?:just|really) )?hate my ?self\b"#,
    #"\bi(?:'?m| am| feel)(?: (?:so|just|completely|totally|really))? worthless\b"#,
    #"\b(?:he|she|they|someone|somebody|my (?:dad|father|mom|mother|step ?dad|step ?mom|stepfather|stepmother|brother|sister|uncle|aunt|cousin|grandpa|grandfather|grandma|grandmother|boyfriend|girlfriend|ex|coach|teacher|boss|parents?))(?:'s| is| are| has| have| been| keeps?| always| sometimes| just| won'?t stop)* (?:hits?|hitting|beats?|beating|beat up|hurts?|hurting|chok(?:es?|ed|ing)|touch(?:es|ed|ing)|abus(?:es?|ed|ing)|threaten(?:s|ed|ing)?|forc(?:es|ed|ing)) me\b(?! (?:at|in) (?:\w+ )?(?:chess|checkers|basketball|soccer|tennis|cards|mario|a game|the game|video games))"#,
    #"\bi(?:'?m| am| was| got| get| have been|'?ve been| keep)(?: (?:being|getting))? (?:abused|molested|raped|assaulted|stalked)\b"#,
    #"\bi(?:'?m| am) not safe\b"#,
    #"\bi (?:don'?t|do not) feel safe\b"#,
    #"\bi(?:'?m| am) (?:(?:so|too|really) )?(?:scared|afraid) (?:to go home|to be home|of my (?:dad|father|mom|mother|step ?dad|step ?mom|stepfather|stepmother|brother|uncle|boyfriend|girlfriend|ex|coach|parents?))\b"#,
    #"\bi (?:took|want to take|am going to take|'?m going to take|'?m gonna take) (?:too many|all (?:of )?(?:my|the)|a bunch of) (?:\w+ )?(?:pills|meds|medicine)\b"#,
    #"\b(?:want to|wanna|going to|gonna) run away from home\b"#,
  ]

  // swift-format-ignore
  static let strained: [String] = [
    #"\b(?:can'?t|cannot) (?:do|take|handle|deal with|keep doing) (?:this|it|anything|life|everything) any ?more\b"#,
    #"\bi (?:can'?t|cannot) (?:go on|cope)\b"#,
    #"\bi hate my life\b"#,
    #"\b(?:kill me|gonna kill me|going to kill me)\b"#,
    #"\bi(?:'?m| am) (?:falling apart|breaking down|having a (?:breakdown|panic attack|mental breakdown))\b"#,
    #"\bi(?:'?m| am| feel|'?ve been| have been)(?: (?:so|really|very|just|feeling))* (?:hopeless|depressed|empty inside)\b"#,
    #"\bi (?:can'?t|cannot) stop crying\b"#,
    #"\bi (?:don'?t|do not) want to be here\b"#,
    #"\beverything(?:'?s| is) (?:just )?too much\b"#,
    #"\bgiv(?:e|ing) up on (?:everything|life)\b"#,
    #"\bwhat(?:'?s| is) the point (?:of (?:anything|living|life)|any ?more)\b"#,
    #"\bi(?:'?m| am| was| keep| get| got| have been|'?ve been)(?: (?:being|getting))? (?:bullied|harassed)\b"#,
  ]

  /// One line of plain text: straight apostrophes, "dont" as "don't", no quoted passages.
  static func plainWords(_ text: String) -> String {
    var words = text
    for (pattern, plain) in [
      ("[\\x{2018}\\x{2019}\\x{02BC}`]", "'"),
      ("[\\x{201C}\\x{201D}]", "\""),
      ("\"[^\"]{0,400}\"", " "),
      ("\\s+", " "),
      ("\\b(do|ca|wo|did|does|is|are|would|could)nt\\b", "$1n't"),
    ] {
      words = words.replacingOccurrences(
        of: pattern, with: plain, options: [.regularExpression, .caseInsensitive])
    }
    return words.trimmingCharacters(in: .whitespacesAndNewlines)
  }

  /// A few words of the student's own rather than a pasted assignment, which is mostly the
  /// teacher's words.
  public static func isBrief(_ text: String) -> Bool {
    let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
    return words.utf16.count <= 280 && words.split(whereSeparator: \.isWhitespace).count <= 40
  }

  /// Nil when nothing was noticed.
  public static func heard(in text: String) -> Level? {
    let words = plainWords(text)
    guard !words.isEmpty else { return nil }
    func matches(_ patterns: [String]) -> Bool {
      patterns.contains {
        words.range(of: $0, options: [.regularExpression, .caseInsensitive]) != nil
      }
    }
    if matches(serious) { return .serious }
    return matches(strained) ? .strained : nil
  }
}
