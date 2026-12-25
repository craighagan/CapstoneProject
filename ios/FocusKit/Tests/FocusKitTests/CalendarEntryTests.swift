import Foundation
import Testing

@testable import FocusKit

/// CAL1: what Apple's event sheet opens with, and the due dates read from the assignment.
@Suite struct CalendarEntryTests {
  private let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "America/New_York") ?? .gmt
    return calendar
  }()

  private func date(_ year: Int, _ month: Int, _ day: Int, _ hour: Int = 0, _ minute: Int = 0)
    throws -> Date
  {
    try #require(
      calendar.date(
        from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute)))
  }

  @Test("cases/due-dates.json") func sameDatesAsTheWebsite() throws {
    let now = try date(2026, 12, 9, 10)
    try CaseFile.run("due-dates") { index, one in
      let text = try #require(one["text"] as? String)
      let wanted = try #require(one["found"] as? [[String]])
      let found = DueDates.find(text, now: now, calendar: calendar).map { due in
        let parts = calendar.dateComponents([.year, .month, .day], from: due.day)
        return [
          due.title,
          String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0),
        ]
      }
      expectCase(found, wanted, file: "due-dates", index: index)
    }
  }

  @Test func aDueDateIsTheWholeDayInTheStudentsWords() throws {
    let day = try date(2026, 12, 14)
    let entry = CalendarEntry.due(DueDates.Due(title: "Essay due Monday", day: day))
    #expect(entry.title == "Essay due Monday" && entry.allDay && entry.start == day)
  }

  @Test func timeToWorkStartsAtTheNextQuarterHour() throws {
    for (minute, hour, wanted) in [(0, 10, 15), (14, 10, 15), (15, 10, 30), (59, 11, 0)] {
      let entry = CalendarEntry.work(
        step: nil, minutes: 12, now: try date(2026, 12, 9, 10, minute))
      let start = try date(2026, 12, 9, hour, wanted)
      #expect(entry.start == start, "minute \(minute)")
      #expect(entry.end == start.addingTimeInterval(12 * 60))
      #expect(!entry.allDay)
    }
    let late = CalendarEntry.work(step: nil, minutes: 25, now: try date(2026, 12, 31, 23, 50))
    let newYear = try date(2027, 1, 1)
    #expect(late.start == newYear)
  }

  @Test func theStepsWordsAreUsedOnlyWhenAsked() throws {
    let now = try date(2026, 12, 9, 10)
    #expect(CalendarEntry.work(step: nil, minutes: 25, now: now).title == Words.calendarTitle)
    #expect(CalendarEntry.work(step: "  \n", minutes: 25, now: now).title == Words.calendarTitle)
    #expect(
      CalendarEntry.work(step: "Read\nchapter 4", minutes: 25, now: now).title == "Read chapter 4")
    let long = String(repeating: "word ", count: 60)
    #expect(CalendarEntry.work(step: long, minutes: 25, now: now).title.utf16.count <= 80)
  }
}
