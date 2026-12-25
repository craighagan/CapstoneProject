import Foundation
import Testing

@testable import FocusKit

/// A step maker that gives fixed answers.
@MainActor
private final class FakeStepMaker: StepMaking {
  var answer: MadeSteps?
  var picked: [String?] = []

  init(_ answer: MadeSteps?) { self.answer = answer }

  func make(from text: String, kindId: String, count: Int, pick: String?) -> MadeSteps? {
    picked.append(pick)
    if pick != nil, case .choice = answer {
      return .steps(["Plan the video"], show: 1, line: "From your assignment")
    }
    return answer
  }
}

@MainActor
@Suite struct StepMakerTests {
  let content: Content
  let store: MemoryStore
  let clock = FakeClock()

  init() throws {
    content = try loadContent()
    store = MemoryStore(limits: content.limits)
  }

  private func planner(_ maker: any StepMaking) -> PlannerModel {
    let model = PlannerModel(content: content, store: store, clock: clock)
    model.stepMaker = maker
    model.setText("Some assignment")
    return model
  }

  /// The same script as the web app, with the web app's own answers.
  @Test("cases/step-maker.json") func matchesTheWebApp() throws {
    let maker = try #require(ScriptStepMaker())
    try CaseFile.run("step-maker") { index, one in
      let made = maker.make(
        from: try #require(one["text"] as? String), kindId: try #require(one["kind"] as? String),
        count: try #require(one["count"] as? Int), pick: one["pick"] as? String)
      let expected = try #require(one["result"] as? JSONObject)
      switch made {
      case .steps(let steps, let show, _):
        expectCase(steps, expected["steps"] as? [String] ?? [], file: "step-maker", index: index)
        expectCase(show, expected["show"] as? Int ?? -1, file: "step-maker", index: index)
      case .choice(let options, _):
        expectCase(options, expected["choice"] as? [String] ?? [], file: "step-maker", index: index)
      case nil:
        expectCase(expected.isEmpty, true, file: "step-maker", index: index)
      }
    }
  }

  @Test func oddTextIsSafe() throws {
    let maker = try #require(ScriptStepMaker())
    #expect(maker.make(from: "", kindId: "other", count: 5, pick: nil) == nil)
    let odd = ["\"\n\u{2028}", "💥💥", String(repeating: "or ", count: 1_500)]
    for text in odd {
      _ = maker.make(from: text, kindId: "nothing", count: 0, pick: "nothing")
    }
    #expect(maker.make(from: "Read chapter 4.", kindId: "reading", count: 5, pick: nil) != nil)
  }

  @Test func madeStepsOpenTheEditorAndSayWhereTheyCameFrom() {
    let model = planner(
      FakeStepMaker(.steps(["One", "Two", "Three"], show: 2, line: "From your assignment")))
    #expect(model.makeSuggested())
    #expect(model.draft.stage == .editor)
    #expect(model.draft.steps.map(\.text) == ["One", "Two"])
    #expect(model.madeLine == "From your assignment")
  }

  @Test func nothingFoundGivesTheStarterSteps() {
    let model = planner(FakeStepMaker(nil))
    model.setKind("essay")
    #expect(model.makeSuggested())
    #expect(model.draft.steps.count == model.draft.stepCount)
    #expect(model.madeLine == nil)
  }

  @Test func twoKindsOfWorkAskFirstAndThenGoOn() {
    let maker = FakeStepMaker(.choice(["Poster", "Video"], line: "Which one?"))
    let model = planner(maker)
    #expect(!model.makeSuggested())
    #expect(model.draft.stage == .assignment)
    #expect(model.workChoice?.options == ["Poster", "Video"])
    model.chooseWork("Something else")
    #expect(model.draft.stage == .assignment)
    model.chooseWork("Video")
    #expect(maker.picked == [nil, "Video"])
    #expect(model.draft.steps.map(\.text) == ["Plan the video"])
    #expect(model.workChoice == nil)
  }

  @Test func changingTheTextTakesTheQuestionAway() {
    let model = planner(FakeStepMaker(.choice(["Poster", "Video"], line: "Which one?")))
    model.makeSuggested()
    model.setText("Read chapter 4")
    #expect(model.workChoice == nil)
  }

  @Test func anIdeaIsTheNextMadeStep() async {
    let model = planner(FakeStepMaker(.steps(["One", "Two"], show: 1, line: "")))
    model.makeSuggested()
    await model.giveIdea()
    #expect(model.idea?.text == "Two")
  }
}
