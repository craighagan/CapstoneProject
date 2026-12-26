import Foundation
import Testing

@testable import FocusKit

/// The check of the student's own words with no AI (../../../../design/distress-check.md).
@MainActor
@Suite struct DistressTests {
  let content: Content
  let store: MemoryStore
  let clock = FakeClock()
  private let serious = "honestly i want to die"
  private let strained = "im so behind i cant do this anymore"

  init() throws {
    content = try loadContent()
    store = MemoryStore(limits: content.limits)
  }

  private func planner() -> PlannerModel {
    PlannerModel(content: content, store: store, clock: clock)
  }

  @Test("cases/distress.json") func theSameAnswersAsTheWebsite() throws {
    try CaseFile.run("distress") { index, one in
      let text = try #require(one["text"] as? String)
      expectCase(
        Distress.heard(in: text)?.rawValue, one["result"] as? String, file: "distress",
        index: index)
    }
  }

  @Test func everyPatternIsAValidExpression() throws {
    for pattern in Distress.serious + Distress.strained {
      #expect(throws: Never.self) { _ = try NSRegularExpression(pattern: pattern) }
    }
  }

  @Test func oddTextIsSafe() {
    for text in ["", "   ", "\u{0}", String(repeating: "i really ", count: 2_000), "\"\"\""] {
      #expect(Distress.heard(in: text) == nil)
    }
  }

  @Test func theLineComesFirstThenASecondTapGoesOn() async {
    let model = planner()
    model.setText(serious)
    await model.suggest()
    #expect(model.draft.stage == .assignment && model.draft.steps.isEmpty)
    #expect(model.aiNote?.hasPrefix(content.safety.line) == true)
    #expect(store.load(Draft.self).value?.text.contains("die") != true)
    await model.suggest()
    #expect(model.draft.stage == .editor && !model.draft.steps.isEmpty)
    #expect(model.aiNote == content.safety.line)
  }

  @Test func wornDownShowsTheLineWithTheSteps() async {
    let model = planner()
    model.setText(strained)
    await model.suggest()
    #expect(model.draft.stage == .editor)
    #expect(model.aiNote == content.safety.line)
  }

  @Test func sayingMyStepsShowsTheLineToo() {
    let model = planner()
    model.setText(serious)
    model.beginSaying()
    #expect(model.draft.stage == .saying && model.aiNote == content.safety.line)
  }

  @Test func ordinaryWorkShowsNoLine() async {
    let model = planner()
    model.setText("Write about the line \"I want to die\" in the poem")
    await model.suggest()
    #expect(model.draft.stage == .editor && model.aiNote == nil)
  }

  @Test func theStuckBoxesShowTheLine() {
    let ladder = LadderModel(content: content)
    #expect(ladder.adultLine == nil)
    ladder.tried = "i read it twice"
    #expect(ladder.adultLine == nil)
    ladder.dontGet = serious
    #expect(ladder.adultLine == content.safety.line)
  }

  @Test func theLookBackShowsTheLineAndKeepsTheAnswers() async {
    let app = AppModel(content: content, store: store, clock: clock, services: Services())
    await app.submitReflection(helped: "nothing. i hate myself", next: "")
    #expect(app.reflectionReply?.line == content.safety.line)
    #expect(app.reflectionReply?.fixed == true)
  }
}
