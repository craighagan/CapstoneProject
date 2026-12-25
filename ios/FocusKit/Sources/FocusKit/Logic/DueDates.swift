import Foundation

/// The due dates written in a pasted assignment, worked out with no AI. The website's findDueDates
/// is the same; both run `cases/due-dates.json`. Nothing is offered when no day can be told ("due
/// next week", "due to the war"). The date only fills in Apple's event sheet: the student sees it,
/// can change it, and saves it.
public enum DueDates {
  public struct Due: Equatable, Sendable {
    /// The student's own words for it, at most 80 characters: "The final draft is due Monday".
    public let title: String
    /// Midnight at the start of that day.
    public let day: Date
  }

  static let most = 3
  static let maxTitle = 80

  private static let weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
  private static let months = [
    "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
  ]
  private static let dayName =
    "sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?"
  private static let monthName =
    "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?"
  private static let due =
    #"\bdue(?:\s+date)?:?\s+(?:is\s+)?(?:on\s+|by\s+|before\s+)?"#

  /// Groups: 1 weekday, 2 to 4 the numbers in 12/18/2026, 5 month name, 6 its day.
  private static let dueDate = Heuristics.regex(
    due + "(?:(" + dayName + #")\.?,?\s+)?"#
      + #"(?:([0-9]{1,2})\/([0-9]{1,2})(?:\/([0-9]{4}|[0-9]{2}))?(?![0-9])|("#
      + monthName + #")\.?\s+([0-9]{1,2})(?![0-9]))"#)
  private static let dueWeekday = Heuristics.regex(due + "(" + dayName + #")\b"#)
  /// A comma ends a part, except the one in "Monday, December 14".
  private static let partEnd = Heuristics.regex(
    #"\s*;\s*|,(?!\s*(?:[0-9]|(?:"# + monthName
      + #")\b))\s*|\s+and\s+(?=[A-Za-z ]{0,30}\bdue\b)"#)
  /// "Dec. 18" is not the end of a sentence.
  private static let monthDot = Heuristics.regex(#"\b("# + monthName + #")\.(?=\s*[0-9])"#)
  private static let endMarks = CharacterSet(charactersIn: ".!?")

  public static func find(_ raw: String, now: Date, calendar: Calendar) -> [Due] {
    var found: [Due] = []
    let capped = Heuristics.capped(raw)
    let text = monthDot.stringByReplacingMatches(
      in: capped, range: whole(capped), withTemplate: "$1")
    for rawLine in text.components(separatedBy: .newlines) {
      var line = Text.trimmed(rawLine)
      if let marker = Heuristics.listMarker.firstMatch(in: rawLine, range: whole(rawLine)),
        let item = group(1, of: marker, in: rawLine)
      {
        line = item
      }
      for sentence in Heuristics.sentences(of: line) {
        for piece in pieces(of: sentence) {
          var part = Text.trimmed(piece)
          while let last = part.unicodeScalars.last, endMarks.contains(last) { part.removeLast() }
          guard part.utf16.count <= maxTitle,
            let day = dueDay(in: part, now: now, calendar: calendar)
          else { continue }
          let title = part.prefix(1).uppercased() + part.dropFirst()
          if !found.contains(where: { $0.title == title }) {
            found.append(Due(title: title, day: day))
          }
        }
      }
    }
    return Array(found.prefix(most))
  }

  private static func pieces(of sentence: String) -> [String] {
    let ns = sentence as NSString
    var parts: [String] = []
    var start = 0
    for match in partEnd.matches(in: sentence, range: whole(sentence)) {
      parts.append(
        ns.substring(with: NSRange(location: start, length: match.range.location - start)))
      start = match.range.location + match.range.length
    }
    parts.append(ns.substring(from: start))
    return parts
  }

  private static func dueDay(in part: String, now: Date, calendar: Calendar) -> Date? {
    let today = calendar.startOfDay(for: now)
    if let match = dueDate.firstMatch(in: part, range: whole(part)) {
      let monthNumber: Int?
      if let digits = group(2, of: match, in: part) {
        monthNumber = Int(digits)
      } else {
        monthNumber = group(5, of: match, in: part).flatMap { name in
          months.firstIndex(of: String(name.lowercased().prefix(3))).map { $0 + 1 }
        }
      }
      let dayNumber = (group(3, of: match, in: part) ?? group(6, of: match, in: part)).flatMap {
        Int($0)
      }
      guard let month = monthNumber, let day = dayNumber else { return nil }
      if let digits = group(4, of: match, in: part), let written = Int(digits) {
        let year = digits.count == 2 ? 2_000 + written : written
        return realDay(year, month, day, calendar)
      }
      let year = calendar.component(.year, from: now)
      guard let found = realDay(year, month, day, calendar) else { return nil }
      // With no year written, a day more than a month ago means next year ("due 1/8" in December).
      if let monthAgo = calendar.date(byAdding: .day, value: -30, to: today), found < monthAgo {
        return realDay(year + 1, month, day, calendar)
      }
      return found
    }
    guard let match = dueWeekday.firstMatch(in: part, range: whole(part)),
      let name = group(1, of: match, in: part),
      let wanted = weekdays.firstIndex(of: String(name.lowercased().prefix(3)))
    else { return nil }
    // The next one after today: 1 to 7 days on.
    let ahead = (wanted - (calendar.component(.weekday, from: now) - 1) + 6) % 7 + 1
    return calendar.date(byAdding: .day, value: ahead, to: today)
  }

  /// The day, or nil when there is no such day (2/30).
  private static func realDay(_ year: Int, _ month: Int, _ day: Int, _ calendar: Calendar) -> Date?
  {
    guard (1...12).contains(month), (1...31).contains(day),
      let date = calendar.date(from: DateComponents(year: year, month: month, day: day)),
      calendar.component(.month, from: date) == month,
      calendar.component(.day, from: date) == day
    else { return nil }
    return date
  }

  private static func whole(_ text: String) -> NSRange {
    NSRange(location: 0, length: (text as NSString).length)
  }

  private static func group(_ index: Int, of match: NSTextCheckingResult, in text: String)
    -> String?
  {
    let range = match.range(at: index)
    return range.location == NSNotFound ? nil : (text as NSString).substring(with: range)
  }
}
