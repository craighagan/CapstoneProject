import Foundation

/// What the step maker found in an assignment.
public enum MadeSteps: Equatable, Sendable {
  /// `show` is how many to put in the editor. `line` says where the steps came from.
  case steps([String], show: Int, line: String)
  /// The assignment offers two or more kinds of work. The student says which one first.
  case choice([String], line: String)
}

/// A kind of work the student can switch to, and the word on its button.
public struct SwitchChoice: Codable, Equatable, Sendable, Identifiable {
  public let id: String
  public let label: String

  public init(id: String, label: String) {
    self.id = id
    self.label = label
  }
}

/// Steps made from a few words of the student's own, with the other kinds of work to offer.
public struct ShortSteps: Equatable, Sendable {
  public let steps: [String]
  public let show: Int
  public let line: String
  public let choices: [SwitchChoice]

  public init(steps: [String], show: Int, line: String, choices: [SwitchChoice]) {
    self.steps = steps
    self.show = show
    self.line = line
    self.choices = choices
  }
}

/// Makes steps from the assignment's own words, with no AI. Nil means it found nothing to do, and
/// the starter steps for the kind are used.
@MainActor
public protocol StepMaking {
  func make(from text: String, kindId: String, count: Int, pick: String?) -> MadeSteps?
  /// The steps for a few words, made for the kind of work the student switched to (nil: the app's
  /// own guess). Nil when there is nothing to switch between, as with a pasted assignment.
  func short(from text: String, kindId: String, count: Int, switchedTo: String?) -> ShortSteps?
}

extension StepMaking {
  public func short(from text: String, kindId: String, count: Int, switchedTo: String?)
    -> ShortSteps?
  {
    nil
  }
}

/// No step maker: the app uses the starter steps.
@MainActor
public struct NoStepMaker: StepMaking {
  public init() {}

  public func make(from text: String, kindId: String, count: Int, pick: String?) -> MadeSteps? {
    nil
  }
}

/// The script's answer, as JSON. All parts are missing when it found nothing.
struct StepMakerReply: Decodable {
  let steps: [String]?
  let show: Int?
  let choice: [String]?
  let line: String?
  let choices: [SwitchChoice]?

  var made: MadeSteps? {
    if let choice, !choice.isEmpty { return .choice(choice, line: line ?? "") }
    guard let steps, !steps.isEmpty else { return nil }
    let shown = min(max(show ?? steps.count, 1), steps.count)
    return .steps(steps, show: shown, line: line ?? "")
  }

  var short: ShortSteps? {
    guard let choices, !choices.isEmpty, case .steps(let steps, let show, let line) = made else {
      return nil
    }
    return ShortSteps(steps: steps, show: show, line: line, choices: choices)
  }
}

/// The question to the script, as JSON.
struct StepMakerRequest: Encodable {
  let text: String
  let kind: String
  let count: Int
  let pick: String?
  var switchedTo: String?

  private enum CodingKeys: String, CodingKey {
    case text, kind, count, pick
    case switchedTo = "as"
  }
}
