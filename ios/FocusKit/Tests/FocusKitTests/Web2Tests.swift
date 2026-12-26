import Foundation
import Testing

@testable import FocusKit

/// WEB2: items from the web session's hand-off.
@MainActor
@Suite struct Web2Tests {
  let content: Content
  let store: MemoryStore
  let clock = FakeClock()

  init() throws {
    content = try loadContent()
    store = MemoryStore(limits: content.limits)
  }

  private func planner() -> PlannerModel {
    PlannerModel(content: content, store: store, clock: clock)
  }

  // MARK: Q2 the main thing and hyphenated sizes

  @Test func theMainThingIsTheFirstSentenceWhenItStartsWithATaskWord() {
    #expect(
      Heuristics.coreTask("Write a 3-page essay on courage. Include a thesis.")
        == "Write a 3-page essay on courage.")
    #expect(Heuristics.coreTask("Read chapter 4. Take notes.") == "Read chapter 4.")
    #expect(Heuristics.coreTask("Persuasive essay\nWrite about uniforms.") == nil)
    #expect(Heuristics.coreTask("Math worksheet: do problems 1-10.") == nil)
    #expect(Heuristics.coreTask("") == nil && Heuristics.coreTask("   \n ") == nil)
    #expect(Heuristics.coreTask("Write " + String(repeating: "x", count: 300)) == nil)
  }

  @Test func theMainThingIsAnExactSliceOfTheText() {
    for text in [
      "Write a 3-page essay on courage. Include a thesis.",
      "  Write the report \u{1F642} now. Due Friday.",
      "Solve the equations on page 5.\r\nShow your work.",
    ] {
      if let core = Heuristics.coreTask(text) {
        #expect(Array(text.utf8).containsRun(Array(core.utf8)), "\(core)")
      }
    }
  }

  @Test func theMainThingIsHiddenWhenItIsTheWholeAssignment() {
    #expect(Heuristics.coreTask("Build an iPhone app") == nil)
    #expect(Heuristics.coreTask("  Write an essay on war.\n") == nil)
  }

  // Both apps run these files, so they show the same lines and refuse the same AI steps.
  @Test("cases/assignment-lines.json") func sameLinesAsTheWebsite() throws {
    try CaseFile.run("assignment-lines") { index, one in
      let text = try #require(one["text"] as? String)
      let lines = try #require(one["lines"] as? [String])
      expectCase(
        Heuristics.coreTask(text), one["main"] as? String, file: "assignment-lines", index: index)
      expectCase(
        Heuristics.findRequirements(text), lines, file: "assignment-lines", index: index)
    }
  }

  @Test("cases/process-steps.json") func sameStepCheckAsTheWebsite() throws {
    try CaseFile.run("process-steps") { index, one in
      let step = try #require(one["step"] as? String)
      let isStep = try #require(one["isStep"] as? Bool)
      expectCase(
        ProcessStep.isProcess(step, limit: 200), isStep, file: "process-steps", index: index)
    }
  }

  @Test("cases/ai-replies.json") func sameRepliesUsedAsOnTheWebsite() throws {
    let word = try loadContent().safety.word
    try CaseFile.run("ai-replies") { index, one in
      let reply = try #require(one["reply"] as? String)
      var used: [String]?
      if case .success(let steps) = StepCoach.parse(reply, limit: 200, word: word) { used = steps }
      expectCase(used, one["steps"] as? [String], file: "ai-replies", index: index)
    }
  }

  @Test func hyphenatedSizesCountAsANumberAndAUnit() {
    #expect(Heuristics.findRequirements("Write a 3-page essay.") == ["Write a 3-page essay."])
    #expect(
      Heuristics.findRequirements("Make a 5-paragraph outline.") == ["Make a 5-paragraph outline."])
    #expect(
      Heuristics.findRequirements("Give a 10-minute talk.") == ["Give a 10-minute talk."])
    #expect(Heuristics.findRequirements("Pick a 3-day holiday.").isEmpty)
  }

  @Test func theMainThingShowsOnlyWhenItIsNotAlreadyARequirementLine() {
    let p = planner()
    p.setText("Write an essay about courage. Include a thesis.")
    #expect(p.coreTaskLine == "Write an essay about courage.")
    p.setText("Write 3 pages about courage.")
    #expect(p.requirementLines == ["Write 3 pages about courage."])
    #expect(p.coreTaskLine == nil)
  }

  // MARK: Q1 Add as a step

  private func inEditor(_ p: PlannerModel, _ text: String) {
    p.setText(text)
    p.beginSaying()
    p.addSaid("Read the prompt")
    p.thatsAll()
  }

  @Test func addAsAStepAppendsTheLineOnceAndOnlyInTheEditor() {
    let p = planner()
    p.setText("Write an essay. Include a thesis.")
    #expect(!p.addRequirementAsStep("Include a thesis."))
    inEditor(p, "Write an essay. Include a thesis.")
    let before = p.draft.steps.count
    #expect(p.addRequirementAsStep("Include a thesis."))
    #expect(p.draft.steps.last?.text == "Include a thesis.")
    #expect(p.isAdded("Include a thesis."))
    #expect(!p.addRequirementAsStep("Include a thesis."))
    #expect(p.draft.steps.count == before + 1)
    #expect(!p.addRequirementAsStep("   "))
  }

  @Test func addAsAStepCutsALongLineAndStopsAtTheStepLimit() {
    let p = planner()
    inEditor(p, "Write an essay.")
    let long = String(repeating: "word ", count: 80)
    #expect(p.addRequirementAsStep(long))
    #expect((p.draft.steps.last?.text.utf16.count ?? 0) <= content.limits.stepLength)
    for i in 0..<(content.limits.savedSteps + 3) { _ = p.addRequirementAsStep("Line \(i)") }
    #expect(p.draft.steps.count <= content.limits.savedSteps)
  }

  @Test func addedShowsOnlyWhileTheStepIsThere() {
    let p = planner()
    inEditor(p, "Write an essay.")
    #expect(!p.isAdded("Include a thesis."))
    #expect(p.addRequirementAsStep("Include a thesis."))
    #expect(p.isAdded("Include a thesis."))
    p.delete(at: IndexSet(integer: p.draft.steps.count - 1))
    #expect(!p.isAdded("Include a thesis."))
    #expect(p.addRequirementAsStep("Include a thesis."))
    #expect(!p.addRequirementAsStep("Include a thesis."))
  }

  @Test func theMainThingSkipsAbbreviationsAndRules() {
    #expect(Heuristics.coreTask("Read ch. 4 carefully.") == nil)
    #expect(Heuristics.coreTask("Read about the U.S. Constitution.") == nil)
    #expect(Heuristics.coreTask("Write about Mr. Smith's farm.") == nil)
    #expect(Heuristics.coreTask("Do not copy from the internet.") == nil)
    #expect(
      Heuristics.coreTask("Do problems 1-10 on page 5. Show work.")
        == "Do problems 1-10 on page 5.")
    #expect(Heuristics.coreTask("Write an essay on war. Due Friday.") == "Write an essay on war.")
  }

  @Test func chunkStepsAreNeverFlaggedAsTwoSteps() {
    let p = planner()
    p.setText("Do questions 1 to 20 at the end of the chapter.")
    p.setKind("problem-set")
    p.setStepCount(5)
    p.makeSuggested()
    for step in p.draft.steps.prefix(5) {
      #expect(!p.looksLikeTwo(step.id), Comment(rawValue: step.text))
    }
  }

  // MARK: Q8 where the student is

  @Test func thePickupSaysKindAndPlaceAndNeverHowLongAway() {
    let a = AppModel(content: content, store: store, clock: clock, services: .none)
    #expect(a.pickupWhere == nil)
    a.planner.setText("Write an essay.")
    a.planner.setKind("essay")
    a.planner.beginSaying()
    for step in ["One", "Two", "Three"] { a.planner.addSaid(step) }
    a.planner.thatsAll()
    #expect(a.planner.start())
    #expect(a.pickupWhere == "Essay, step 1 of 3")
    _ = a.choose(.done, stepId: a.currentStep!.id)
    #expect(a.pickupWhere == "Essay, step 2 of 3")
    #expect(Words.pickupWhere(kind: nil, step: 2, of: 5) == "Step 2 of 5")
  }

  @Test func thePickupLeavesOutTheKindForSomethingElseAndShowsNothingWhenDone() {
    let a = AppModel(content: content, store: store, clock: clock, services: .none)
    a.planner.setText("Do the thing.")
    a.planner.beginSaying()
    a.planner.addSaid("Only step")
    a.planner.thatsAll()
    #expect(a.planner.start())
    #expect(a.pickupWhere == "Step 1 of 1")
    _ = a.choose(.done, stepId: a.currentStep!.id)
    #expect(a.pickupWhere == nil)
  }

  // MARK: C1 and C2

  @Test func theNewProcessWordsAreAcceptedAndAnswerLikeOnesStillAreNot() {
    for step in [
      "Develop a thesis in one sentence", "Determine what the question asks",
      "Determine whether the question asks for a list", "Analyze the first source",
      "Analyse the graph", "Compose the opening line", "Examine the example",
      "Prepare your notes", "Submit the draft", "Double-check the title",
      "Check that your answer does what the question asks",
      "Spend 10 minutes at 3:30 pm on the first step",
    ] {
      #expect(ProcessStep.isProcess(step, limit: 200), "\(step)")
    }
    for step in [
      "The answer is 42", "Because courage matters", "In conclusion, courage wins",
      "Courage is the strength to act", "Develop 3x = 15",
      // Claim-style steps that an answer could hide in:
      "Develop the thesis that courage is acting despite fear",
      "Determine that courage is the key theme",
      "Evaluate the claim that courage requires fear",
      "Compose: courage is bravery", "Prepare a thesis: courage defines heroes",
      "Prepare: the sky is blue today", "Compose the sentence \"Courage is acting\"",
      "Compose: 'Courage is key'",
      "Write \u{201C}courage is acting despite fear\u{201D} as your thesis",
    ] {
      #expect(!ProcessStep.isProcess(step, limit: 200), "\(step)")
    }
  }

  @Test func aReplyThatRepeatsAStepIsNotUsed() {
    let word = content.safety.word
    let loop = "Read the prompt\nWrite one sentence\nread the prompt."
    if case .success = StepCoach.parse(loop, limit: 200, word: word) {
      Issue.record("a repeated step was accepted")
    }
    if case .failure = StepCoach.parse(
      "Read the prompt\nWrite one sentence\nList three points", limit: 200, word: word)
    {
      Issue.record("a good list was refused")
    }
  }

  // MARK: C4 and C6

  @Test func theLookBackReplyDoesNotCountQuestions() {
    #expect(!Words.reflectionFixed.lowercased().contains("two"))
    #expect(content.coach.moves["weeklyReflection"]?.fallback == Words.reflectionFixed)
  }

  @Test func theAppsOwnStarterStepsAreNeverFlaggedAsTwoSteps() {
    let p = planner()
    for kind in content.kinds {
      p.reset()
      p.setText("Some assignment")
      p.setKind(kind.id)
      p.setStepCount(8)
      p.makeSuggested()
      for step in p.draft.steps {
        #expect(!p.looksLikeTwo(step.id), "\(kind.id): \(step.text)")
        #expect(StepReview.note(for: step.text, in: content) == nil, "\(kind.id): \(step.text)")
      }
    }
  }
}

extension Array where Element == UInt8 {
  fileprivate func containsRun(_ needle: [UInt8]) -> Bool {
    guard !needle.isEmpty, needle.count <= count else { return needle.isEmpty }
    for start in 0...(count - needle.count)
    where Array(self[start..<start + needle.count]) == needle {
      return true
    }
    return false
  }
}
