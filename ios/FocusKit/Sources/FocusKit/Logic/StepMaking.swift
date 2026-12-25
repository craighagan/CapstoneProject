import Foundation

/// What the step maker found in an assignment.
public enum MadeSteps: Equatable, Sendable {
  /// `show` is how many to put in the editor. `line` says where the steps came from.
  case steps([String], show: Int, line: String)
  /// The assignment offers two or more kinds of work. The student says which one first.
  case choice([String], line: String)
}

/// Makes steps from the assignment's own words, with no AI. Nil means it found nothing to do, and
/// the starter steps for the kind are used.
@MainActor
public protocol StepMaking {
  func make(from text: String, kindId: String, count: Int, pick: String?) -> MadeSteps?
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

  var made: MadeSteps? {
    if let choice, !choice.isEmpty { return .choice(choice, line: line ?? "") }
    guard let steps, !steps.isEmpty else { return nil }
    let shown = min(max(show ?? steps.count, 1), steps.count)
    return .steps(steps, show: shown, line: line ?? "")
  }
}

/// The question to the script, as JSON.
struct StepMakerRequest: Encodable {
  let text: String
  let kind: String
  let count: Int
  let pick: String?
}
