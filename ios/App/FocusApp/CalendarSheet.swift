import EventKit
import EventKitUI
import FocusKit
import SwiftUI

/// Apple's own event sheet, filled in (CAL1). It runs outside the app and needs no calendar
/// permission (iOS 17 and later). The student picks the calendar and saves or cancels.
struct CalendarSheet: UIViewControllerRepresentable {
  let entry: CalendarEntry
  /// True when the student saved the event.
  let finished: (Bool) -> Void

  func makeCoordinator() -> Coordinator { Coordinator(finished: finished) }

  func makeUIViewController(context: Context) -> EKEventEditViewController {
    let store = EKEventStore()
    let event = EKEvent(eventStore: store)
    event.title = entry.title
    event.startDate = entry.start
    event.endDate = entry.end
    event.isAllDay = entry.allDay
    let controller = EKEventEditViewController()
    controller.eventStore = store
    controller.event = event
    controller.editViewDelegate = context.coordinator
    return controller
  }

  func updateUIViewController(_ controller: EKEventEditViewController, context: Context) {}

  @MainActor
  final class Coordinator: NSObject, @preconcurrency EKEventEditViewDelegate {
    private let finished: (Bool) -> Void

    init(finished: @escaping (Bool) -> Void) {
      self.finished = finished
    }

    func eventEditViewController(
      _ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction
    ) {
      finished(action == .saved)
    }
  }
}

/// "Put it on my calendar", with the switch that puts the step's words in the title. The switch is
/// off every time and is not saved.
struct CalendarRow: View {
  let step: String
  let minutes: Int
  @State private var showsStep = false
  @State private var entry: CalendarEntry?
  @State private var added = false

  var body: some View {
    VStack(alignment: .leading, spacing: Theme.Space.small) {
      Button(Words.putOnCalendar) {
        added = false
        entry = .work(step: showsStep ? step : nil, minutes: minutes, now: Date())
      }
      .buttonStyle(LinkButtonStyle())
      .accessibilityIdentifier("put-on-calendar")
      Toggle(Words.calendarShowStep, isOn: $showsStep)
        .font(Theme.Typography.small)
        .foregroundStyle(Theme.Palette.ink)
        .accessibilityIdentifier("calendar-show-step")
      if showsStep {
        Text(Words.calendarWarning).font(Theme.Typography.small)
          .foregroundStyle(Theme.Palette.quiet)
          .accessibilityIdentifier("calendar-warning")
      }
      if added {
        Text(Words.calendarAdded).font(Theme.Typography.small)
          .foregroundStyle(Theme.Palette.quiet)
          .accessibilityIdentifier("calendar-added")
      }
    }
    .sheet(item: $entry) { entry in
      CalendarSheet(entry: entry) { saved in
        added = saved
        showsStep = false
        self.entry = nil
      }
      .ignoresSafeArea()
    }
  }
}

/// One button for each thing the assignment says is due, with its own words and date.
struct DueDateRows: View {
  let dues: [DueDates.Due]
  @State private var entry: CalendarEntry?
  @State private var added = false

  var body: some View {
    VStack(alignment: .leading, spacing: Theme.Space.small) {
      ForEach(dues, id: \.title) { due in
        Button(Words.putDueOnCalendar(due.title)) {
          added = false
          entry = .due(due)
        }
        .buttonStyle(LinkButtonStyle())
        .accessibilityIdentifier("due-on-calendar")
      }
      Text(Words.calendarWarning).font(Theme.Typography.small)
        .foregroundStyle(Theme.Palette.quiet)
      if added {
        Text(Words.calendarAdded).font(Theme.Typography.small)
          .foregroundStyle(Theme.Palette.quiet)
          .accessibilityIdentifier("due-added")
      }
    }
    .sheet(item: $entry) { entry in
      CalendarSheet(entry: entry) { saved in
        added = saved
        self.entry = nil
      }
      .ignoresSafeArea()
    }
  }
}
