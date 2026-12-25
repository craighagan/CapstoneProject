import Foundation
import Testing

@testable import FocusKit

/// A model whose reply arrives only when the test lets it.
private final class HeldModel: LanguageModel, @unchecked Sendable {
  private let lock = NSLock()
  private var waiting: [AsyncThrowingStream<String, any Error>.Continuation] = []

  var availability: ModelAvailability { .available }
  var contextSize: Int { 4096 }
  func tokenCount(of text: String) async -> Int? { nil }
  func stream(instructions: String, messages: [ChatMessage]) -> AsyncThrowingStream<
    String, any Error
  > {
    AsyncThrowingStream { continuation in lock.withLock { waiting.append(continuation) } }
  }

  var isAsked: Bool { lock.withLock { !waiting.isEmpty } }

  /// Answers every request still waiting.
  func answer(_ text: String) {
    let all = lock.withLock { () -> [AsyncThrowingStream<String, any Error>.Continuation] in
      let now = waiting
      waiting = []
      return now
    }
    for one in all {
      one.yield(text)
      one.finish()
    }
  }

  func fail() {
    let all = lock.withLock { () -> [AsyncThrowingStream<String, any Error>.Continuation] in
      let now = waiting
      waiting = []
      return now
    }
    for one in all { one.finish(throwing: ModelFailure.unavailable) }
  }
}

/// Nothing the student did is lost or undone (the 2026-12-25 review).
@MainActor
@Suite struct KeepsWorkTests {
  let content: Content
  let store: MemoryStore
  let clock = FakeClock()
  private let model = HeldModel()

  init() throws {
    content = try loadContent()
    store = MemoryStore(limits: content.limits)
  }

  private func app() -> AppModel {
    AppModel(
      content: content, store: store, clock: clock, services: Services(languageModel: model))
  }

  /// Starts the request and waits until the model has been asked.
  private func ask(_ work: @escaping @MainActor () async -> Void) async -> Task<Void, Never> {
    let task = Task { await work() }
    for _ in 0..<3000 where !model.isAsked { await Task.yield() }
    #expect(model.isAsked)
    return task
  }

  @Test func aLateReplyDoesNotReplaceStepsTheStudentIsSaying() async {
    let a = app()
    a.planner.setText("Some work")
    let task = await ask { await a.planner.suggest() }
    a.planner.beginSaying()
    a.planner.addSaid("My own step")
    model.answer("Read the question\nWrite one line")
    await task.value
    #expect(a.planner.draft.stage == .saying)
    #expect(a.planner.draft.steps.map(\.text) == ["My own step"])
    #expect(!a.planner.thinking)
  }

  @Test func aReplyForAnOlderAssignmentIsNotUsed() async {
    let a = app()
    a.planner.setText("Some work")
    let task = await ask { await a.planner.suggest() }
    a.planner.setText("Other work")
    model.answer("Read the question\nWrite one line")
    await task.value
    #expect(a.planner.draft.stage == .assignment)
    #expect(a.planner.draft.text == "Other work")
    #expect(a.planner.draft.steps.isEmpty)
    #expect(a.planner.aiNote == Words.stoppedForChange)
  }

  @Test func deleteEverythingIsNotUndoneByALateReply() async {
    let a = app()
    a.planner.setText("Some work")
    let task = await ask { await a.planner.suggest() }
    #expect(a.eraseEverything())
    model.answer("Read the question\nWrite one line")
    await task.value
    #expect(a.planner.draft == .empty)
    #expect(store.rawRead(Draft.fileName) == nil)
  }

  @Test func aLateIdeaIsNotShownOnAnotherScreen() async {
    let a = app()
    a.planner.setText("Some work")
    a.planner.beginSaying()
    let task = await ask { await a.planner.giveIdea() }
    a.planner.backToAssignment()
    model.answer("Read the question")
    await task.value
    #expect(a.planner.idea == nil)
    #expect(!a.planner.thinking)
  }

  @Test func anIdeaTakenIntoTheStudentsOwnListIsLabelledAsMixed() async {
    let a = app()
    a.planner.setText("Some work")
    a.planner.beginSaying()
    a.planner.addSaid("My own step")
    let task = await ask { await a.planner.giveIdea() }
    model.answer("Read the question")
    await task.value
    a.planner.useIdea()
    #expect(a.planner.draft.mixedAI)
    #expect(a.planner.draft.fromAI)
    // It is saved, so the label is right after the app was closed.
    #expect(store.load(Draft.self).value?.mixedAI == true)
    a.planner.beginSaying()
    #expect(!a.planner.draft.mixedAI)
  }

  @Test func theLineSayingWhereStepsCameFromIsSaved() throws {
    var draft = Draft(text: "Some work", madeLine: "From your assignment")
    draft.stage = .editor
    try store.save(draft)
    #expect(app().planner.madeLine == "From your assignment")
  }

  @Test func aFailedReplyKeepsWhatWasTypedWhileWaiting() async {
    let a = app()
    a.talk.draft = "first"
    a.talk.send()
    for _ in 0..<3000 where !model.isAsked { await Task.yield() }
    a.talk.draft = "second"
    model.fail()
    for _ in 0..<3000 where a.talk.isReplying { await Task.yield() }
    #expect(a.talk.draft == "first\nsecond")
  }

  @Test func aThoughtThatCannotBeSavedIsNotCalledSaved() {
    let a = app()
    store.failWritesTo = ParkedThoughts.fileName
    #expect(!a.park("Buy milk"))
    #expect(a.parked.items.isEmpty)
    store.failWritesTo = RecallAnswers.fileName
    #expect(!a.saveRecall("Courage can be quiet", stepId: nil))
    store.failWritesTo = nil
    #expect(a.park("Buy milk"))
    #expect(a.saveNote == nil)
  }

  @Test func aStepThatCannotBeSavedSaysSoEvenAfterAnotherFileSaves() throws {
    let a = app()
    a.planner.setText("Some work")
    a.planner.beginSaying()
    a.planner.addSaid("One")
    a.planner.addSaid("Two")
    a.planner.thatsAll()
    #expect(a.planner.start())
    store.failWritesTo = SavedWork.fileName
    let step = try #require(a.currentStep)
    a.choose(.done, stepId: step.id)
    #expect(a.saveNote == Words.couldNotSave)
    #expect(a.park("Buy milk"))
    #expect(a.saveNote == Words.couldNotSave)
  }
}

/// The microphone belongs to the box that started it, and stops when that box goes away.
@MainActor
@Suite struct MicrophoneOwnerTests {
  private func model(_ input: FakeSpeechInput, _ clock: FakeClock) throws -> DictationModel {
    let store = MemoryStore(limits: try loadContent().limits)
    return DictationModel(input: input, store: store, clock: clock, limit: 200)
  }

  @Test func leavingTheScreenTurnsTheMicrophoneOff() async throws {
    let input = FakeSpeechInput()
    let clock = FakeClock()
    let m = try model(input, clock)
    let box = UUID()
    await m.toggle(existing: "", owner: box)
    #expect(m.isListening)
    #expect(m.owner == box)
    m.release(owner: UUID())  // another box going away changes nothing
    #expect(m.owner == box)
    m.release(owner: box)
    await settle()
    #expect(m.state == .idle)
    #expect(m.owner == nil)
    #expect(!input.isListening)
  }
}
