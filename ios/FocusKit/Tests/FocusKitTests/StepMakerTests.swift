import Foundation
import Testing

@testable import FocusKit

/// A step maker that gives fixed answers.
@MainActor
private final class FakeStepMaker: StepMaking {
  var answer: MadeSteps?
  var picked: [String?] = []
  /// What `short` gives for each kind switched to; "" is the app's own guess.
  var shorts: [String: ShortSteps] = [:]

  init(_ answer: MadeSteps?) { self.answer = answer }

  func make(from text: String, kindId: String, count: Int, pick: String?) -> MadeSteps? {
    picked.append(pick)
    if pick != nil, case .choice = answer {
      return .steps(["Plan the video"], show: 1, line: "From your assignment")
    }
    return answer
  }

  func short(from text: String, kindId: String, count: Int, switchedTo: String?) -> ShortSteps? {
    shorts[switchedTo ?? ""]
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
      let text = try #require(one["text"] as? String)
      let kind = try #require(one["kind"] as? String)
      let count = try #require(one["count"] as? Int)
      let expected = try #require(one["result"] as? JSONObject)
      let short = maker.short(
        from: text, kindId: kind, count: count, switchedTo: one["as"] as? String)
      let offered = (expected["choices"] as? [JSONObject] ?? []).compactMap { $0["id"] as? String }
      expectCase((short?.choices ?? []).map(\.id), offered, file: "step-maker", index: index)
      if one["as"] != nil {
        expectCase(
          short?.steps ?? [], expected["steps"] as? [String] ?? [], file: "step-maker",
          index: index)
        return
      }
      let made = maker.make(from: text, kindId: kind, count: count, pick: one["pick"] as? String)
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

  // MARK: "Not quite? Switch to:"

  private func switchable() -> FakeStepMaker {
    let maker = FakeStepMaker(.steps(["Run it", "Change one thing"], show: 2, line: "Made"))
    maker.shorts = [
      "": ShortSteps(
        steps: ["Run it", "Change one thing"], show: 2, line: "Made",
        choices: [SwitchChoice(id: "make", label: "Make")]),
      "make": ShortSteps(
        steps: ["Sketch it", "Build it", "Check it"], show: 2, line: "Made",
        choices: [SwitchChoice(id: "fix", label: "Fix")]),
    ]
    return maker
  }

  @Test func switchingTheKindMakesTheStepsAgain() {
    let model = planner(switchable())
    model.makeSuggested()
    #expect(model.switchChoices.map(\.id) == ["make"])
    model.switchKind(to: "nonsense")
    #expect(model.draft.steps.map(\.text) == ["Run it", "Change one thing"])
    model.switchKind(to: "make")
    #expect(model.draft.steps.map(\.text) == ["Sketch it", "Build it"])
    #expect(model.switchChoices.map(\.id) == ["fix"])
    #expect(model.madeLine == "Made" && model.draft.suggested && !model.draft.fromAI)
  }

  @Test func changingAStepTakesTheSwitchAway() {
    let model = planner(switchable())
    model.makeSuggested()
    model.setStepText(model.draft.steps[0].id, "My own words")
    #expect(model.switchChoices.isEmpty)
    model.switchKind(to: "make")
    #expect(model.draft.steps[0].text == "My own words")
  }

  @Test func theSwitchIsStillThereAfterClosingTheApp() {
    let maker = switchable()
    let model = planner(maker)
    model.makeSuggested()
    model.switchKind(to: "make")
    let again = PlannerModel(content: content, store: store, clock: clock, draft: model.draft)
    again.stepMaker = maker
    #expect(again.switchChoices.map(\.id) == ["fix"])
    again.makeSuggested()
    #expect(again.draft.switchedTo == nil)
  }

  @Test func aPastedAssignmentAndStepsFromAnAIHaveNoSwitch() {
    let model = planner(FakeStepMaker(.steps(["One"], show: 1, line: "Made")))
    model.makeSuggested()
    #expect(model.switchChoices.isEmpty)
    let other = planner(switchable())
    other.importSteps(["Run it", "Change one thing"], kindId: nil)
    #expect(other.switchChoices.isEmpty)
  }

  @Test func anIdeaIsTheNextMadeStep() async {
    let model = planner(FakeStepMaker(.steps(["One", "Two"], show: 1, line: "")))
    model.makeSuggested()
    await model.giveIdea()
    #expect(model.idea?.text == "Two")
  }
}
