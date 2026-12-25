import Foundation

/// What Apple's event sheet opens with (CAL1). The student picks the calendar, can change
/// everything, and saves or cancels. The app keeps no copy and never learns what happens next.
public struct CalendarEntry: Identifiable, Equatable, Sendable {
  public let title: String
  public let start: Date
  public let end: Date
  public let allDay: Bool

  public var id: String { "\(title)|\(start.timeIntervalSince1970)" }

  /// Something the assignment says is due: the whole of that day.
  public static func due(_ due: DueDates.Due) -> CalendarEntry {
    CalendarEntry(title: due.title, start: due.day, end: due.day, allDay: true)
  }

  /// A time to work, from the next quarter of an hour. The step's words are used only when the
  /// student asked for them.
  public static func work(step: String?, minutes: Int, now: Date) -> CalendarEntry {
    let quarter: TimeInterval = 15 * 60
    let next = (now.timeIntervalSinceReferenceDate / quarter).rounded(.down) + 1
    let start = Date(timeIntervalSinceReferenceDate: next * quarter)
    let words = Text.trimmed(
      (step ?? "").components(separatedBy: .newlines).joined(separator: " "))
    return CalendarEntry(
      title: words.isEmpty ? Words.calendarTitle : Text.cut(words, to: 80), start: start,
      end: start.addingTimeInterval(TimeInterval(max(1, minutes)) * 60), allDay: false)
  }
}
