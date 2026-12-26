import Foundation
import JavaScriptCore

/// Runs `Shared/step-maker.js`, the same step maker the web app uses, so both apps give the same
/// steps. JavaScriptCore is part of iOS. The script has no network, no files and no web page: text
/// goes in and text comes out. Any failure gives nil, and the app uses the starter steps.
@MainActor
public final class ScriptStepMaker: StepMaking {
  private let source: String
  private var context: JSContext?

  /// Nil when the script is not in the app.
  public init?() {
    guard
      let url = Bundle.module.url(
        forResource: "step-maker", withExtension: "js", subdirectory: "Shared"),
      let source = try? String(contentsOf: url, encoding: .utf8)
    else {
      return nil
    }
    self.source = source
  }

  public func make(from text: String, kindId: String, count: Int, pick: String?) -> MadeSteps? {
    ask(StepMakerRequest(text: text, kind: kindId, count: count, pick: pick))?.made
  }

  public func short(from text: String, kindId: String, count: Int, switchedTo: String?)
    -> ShortSteps?
  {
    ask(
      StepMakerRequest(text: text, kind: kindId, count: count, pick: nil, switchedTo: switchedTo))?
      .short
  }

  private func ask(_ question: StepMakerRequest) -> StepMakerReply? {
    guard let context = ready(),
      let maker = context.objectForKeyedSubscript("stepMaker"),
      let data = try? JSONEncoder().encode(question),
      let request = String(data: data, encoding: .utf8)
    else {
      return nil
    }
    context.exception = nil
    let answer = maker.invokeMethod("make", withArguments: [request])
    guard context.exception == nil, let answer, answer.isString, let json = answer.toString() else {
      return nil
    }
    return try? JSONDecoder().decode(StepMakerReply.self, from: Data(json.utf8))
  }

  /// The script is loaded the first time steps are asked for, not at launch.
  private func ready() -> JSContext? {
    if let context { return context }
    guard let fresh = JSContext() else { return nil }
    fresh.evaluateScript(source)
    guard fresh.exception == nil else { return nil }
    context = fresh
    return fresh
  }
}
