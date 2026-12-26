import Foundation
import Observation

/// The assignment screen, the "say my steps" screen and the editor. Holds no screen code.
@MainActor
@Observable
public final class PlannerModel {
  public static let stepCounts = [3, 5, 8]

  public private(set) var draft: Draft
  /// A calm line shown when something could not be saved.
  public private(set) var saveNote: String?
  /// True after Make was pressed with no words.
  public private(set) var showEmptyNote = false
  /// Called when Start succeeds, with the saved steps.
  public var onStart: (SavedWork) -> Void = { _ in }
  /// The step coach, when the phone has an AI. Without it everything uses the starter steps.
  public var coach: StepCoach?
  /// "Use AI to suggest steps". Off: steps and ideas are made with no AI. Set by the app, which
  /// holds the settings.
  public var useAI: () -> Bool = { true }
  /// Makes steps from the assignment's own words. The default finds nothing, so the starter steps
  /// are used.
  public var stepMaker: any StepMaking = NoStepMaker()
  /// Two or more kinds of work the assignment offers, waiting for the student to say which.
  public private(set) var workChoice: WorkChoice?
  /// Where the steps came from, when the step maker made them.
  public var madeLine: String? { draft.madeLine }
  /// A calm line about what the AI did (for example, that starter steps were used instead).
  public private(set) var aiNote: String?
  /// The AI is working on a suggestion.
  public private(set) var thinking = false
  /// Goes up with each request and on `reset`, so only the newest request may change anything.
  private var aiRun = 0
  /// The split-nudge question move. Nil means no AI, so no Ask me a question link.
  public var nudgeMove: CoachMove?
  /// The label of the student's own AI service when it is the one in use. Set by the app model.
  public var ownServiceLabel: () -> String? = { nil }
  /// Steps already asked about in this app run. Memory only; one call per step id.
  private var nudgeAsked: Set<Int> = []
  private var nudgeQuestions: [Int: (text: String, question: String)] = [:]
  /// Bumped when the draft is replaced, so a late answer for an older draft is dropped.
  private var nudgeEpoch = 0
  /// Steps whose review question the student skipped in this editing session. Not saved.
  private var reviewDismissed: Set<Int> = []
  /// AI split-nudge questions already rated in this editing session. Memory only.
  private var ratedNudges: Set<Int> = []
  public var onFeedback: ((String, FeedbackRating) -> Void)?
  /// The record lines the step coach may start from for a class (C9). Set by the app, which holds
  /// the record and has already dropped anything the student deleted.
  public var recordLines: (String?) -> [LearnerRecord.Entry] = { _ in [] }
  /// The steps kept from an earlier assignment for a class (COURSE1), read straight from the
  /// record, not through the AI's selector. Set by the app.
  public var courseSteps: (String) -> [String] = { _ in [] }
  /// The student's own words about how they work, already gated by the switch (HOW1). Set by the
  /// app. Used for step suggestions and ideas only, never for Check my steps.
  public var aboutWork: () -> String = { "" }
  /// The last "Check my steps" result, with the assignment text it was made from. Memory only.
  private var requirementsCheck: (assignment: String, result: RequirementsCheck)?
  /// True while the check is running. A second tap does nothing.
  public private(set) var checkingRequirements = false

  /// One idea for the next step, waiting for the student to use it or not.
  public private(set) var idea: Idea?

  /// One suggested step, from the AI or from the starter steps.
  public struct Idea: Equatable, Sendable {
    public let text: String
    public let fromAI: Bool
  }

  /// The kinds of work to choose from, and the question to ask.
  public struct WorkChoice: Equatable, Sendable {
    public let options: [String]
    public let line: String
  }

  private let content: Content
  private let store: any Store
  private let clock: any AppClock

  public init(content: Content, store: any Store, clock: any AppClock, draft: Draft = .empty) {
    self.content = content
    self.store = store
    self.clock = clock
    self.draft = draft.limited(by: content.limits)
  }

  public var kinds: [Content.Kind] { content.kinds }

  /// Back to an empty planner without saving anything (after Delete everything).
  public func reset() {
    draft = .empty
    kindPicked = false
    forgetNudges()
    saveNote = nil
    aiNote = nil
    idea = nil
    thinking = false
    showEmptyNote = false
    workChoice = nil
    adultShownFor = nil
    shortCache = nil
    aiRun += 1  // a reply still on its way is dropped
  }

  // MARK: Assignment

  /// Takes what the student typed or pasted. Cut to the paste limit; the end is cut, not the start.
  public func setText(_ raw: String) {
    let limit = content.limits.pasteLength
    draft.truncated = raw.utf16.count > limit
    draft.text = Text.cut(raw, to: limit)
    showEmptyNote = false
    workChoice = nil  // the question was about the old words
    persist()
  }

  /// The optional class label. Blank is none; the length limit is in `LearnerRecord`.
  /// The label is kept as typed (cut to the limit) so spaces survive while typing. It is trimmed
  /// when it is saved with the assignment.
  public func setCourse(_ raw: String) {
    draft.course = LearnerRecord.Entry.cutLabel(raw)
    persist()
  }

  public func setKind(_ id: String) {
    guard content.kinds.contains(where: { $0.id == id }) else { return }
    kindPicked = true
    draft.kindId = id
    persist()
  }

  // MARK: Suggestions from the pasted text, no AI (HEUR1)

  /// True once the student has picked a kind in this run (a chip or Use this). Memory only: after
  /// a relaunch with the kind still "Something else", the suggestion may show again.
  public private(set) var kindPicked = false
  @ObservationIgnored private var heuristicCache:
    (text: String, kind: String?, lines: [String], core: String?)?

  private func heuristics() -> (kind: String?, lines: [String], core: String?) {
    let text = PastedText.clean(draft.text)
    if let cached = heuristicCache, cached.text == text {
      return (cached.kind, cached.lines, cached.core)
    }
    let kind = Heuristics.suggestKind(text)
    let lines = Heuristics.findRequirements(text)
    let core = Heuristics.coreTask(text)
    heuristicCache = (text, kind, lines, core)
    return (kind, lines, core)
  }

  /// The kind the pasted text clearly points at, only while the kind is still "Something else", the
  /// student has not picked one, and the suggestion is one of ours. Nothing is picked for them.
  public var lookedLikeKindId: String? {
    guard draft.stage == .assignment, !kindPicked, draft.kindId == "other",
      let kind = heuristics().kind, kind != "other",
      content.kinds.contains(where: { $0.id == kind })
    else { return nil }
    return kind
  }

  /// The label for `lookedLikeKindId`, as the kind chips show it.
  public var lookedLikeLabel: String? {
    lookedLikeKindId.flatMap { id in content.kinds.first { $0.id == id }?.label }
  }

  /// "Use this" on the Looks like line.
  public func useLookedLikeKind() {
    if let id = lookedLikeKindId { setKind(id) }
  }

  /// Lines from the pasted text that say what the finished work must have, copied exactly. At most
  /// six. Empty when there are none. Not saved.
  public var requirementLines: [String] { heuristics().lines }

  /// "The main thing": the first sentence when it starts with a task word, copied exactly, and only
  /// when it is not already one of the requirement lines.
  public var coreTaskLine: String? {
    let found = heuristics()
    guard let core = found.core, !found.lines.contains(core) else { return nil }
    return core
  }

  @ObservationIgnored private var dueCache: (text: String, today: Date, found: [DueDates.Due])?

  /// What the assignment says is due, for Apple's event sheet. Worked out again when the text or
  /// the day changes. Not saved.
  public var dueDates: [DueDates.Due] {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    let text = PastedText.clean(draft.text)
    let today = calendar.startOfDay(for: clock.now)
    if let cached = dueCache, cached.text == text, cached.today == today { return cached.found }
    let found = DueDates.find(text, now: clock.now, calendar: calendar)
    dueCache = (text, today, found)
    return found
  }

  /// True when the draft already has this line as a step (as it would be added). Worked out from
  /// the draft each time, so deleting or replacing the step shows "Add as a step" again.
  public func isAdded(_ line: String) -> Bool {
    let wanted = Text.cut(Text.trimmed(line), to: content.limits.stepLength)
    return !wanted.isEmpty && draft.steps.contains { Text.trimmed($0.text) == wanted }
  }

  /// "Add as a step": the student chose this line, so it is appended as a step, cut to the step
  /// length. Only in the editor; a second tap on the same line does nothing.
  @discardableResult
  public func addRequirementAsStep(_ line: String) -> Bool {
    let text = Text.trimmed(line)
    guard draft.stage == .editor, !text.isEmpty, !isAdded(text),
      addStep(Text.cut(text, to: content.limits.stepLength)) != nil
    else { return false }
    return true
  }

  public func setStepCount(_ count: Int) {
    guard Self.stepCounts.contains(count) else { return }
    draft.stepCount = count
    persist()
  }

  /// The steps from last time for the class typed on the assignment screen. Empty when there is no
  /// class, no earlier line for it, or the student deleted the line.
  public var lastTimeSteps: [String] {
    guard draft.stage == .assignment, let course = draft.course else { return [] }
    return courseSteps(course)
  }

  /// "Use my <class> steps from last time": opens the editor with them to change. Does nothing
  /// when there are none, or from any screen but the assignment screen.
  @discardableResult
  public func useLastTimeSteps() -> Bool {
    let texts = lastTimeSteps
    guard !texts.isEmpty, let course = draft.course else { return false }
    let limit = content.limits.stepLength
    let chosen = texts.map { Text.trimmed(Text.cut($0, to: limit)) }.filter { !$0.isEmpty }
      .prefix(content.limits.savedSteps)
    guard !chosen.isEmpty else { return false }
    draft.steps = []
    draft.nextId = 0
    draft.nudgeDismissed = []
    forgetNudges()
    for text in chosen { append(text) }
    draft.fromAI = false
    draft.mixedAI = false
    draft.madeLine = nil
    draft.aiClass = nil
    // The student did not write these this time, so What I did counts them as suggested.
    draft.suggested = true
    draft.reusedFromClass = course
    draft.stage = .editor
    persist()
    return true
  }

  /// There is an AI to switch on or off.
  public var hasAI: Bool { coach?.isAvailable == true }

  public var hasAssignmentText: Bool {
    !PastedText.clean(draft.text).isEmpty
  }

  /// "Suggest some to start": steps made from the assignment, or the starter steps when there is
  /// nothing to go on. They open in the editor, never on the work screen. When the assignment
  /// offers two kinds of work, this only asks which one; `chooseWork` goes on from there.
  @discardableResult
  public func makeSuggested(pick: String? = nil) -> Bool {
    guard hasAssignmentText else {
      showEmptyNote = true
      return false
    }
    workChoice = nil
    let chosen: [String]
    var made: String?
    let text = PastedText.clean(draft.text)
    switch stepMaker.make(from: text, kindId: draft.kindId, count: draft.stepCount, pick: pick) {
    case .choice(let options, let line):
      workChoice = WorkChoice(options: options, line: line)
      return false
    case .steps(let steps, let show, let line):
      chosen = steps.prefix(show).map { Text.cut($0, to: content.limits.stepLength) }
      made = line
    case nil:
      let all = StarterSteps.steps(
        for: draft.kindId, pastedText: text, in: content, chunkCount: draft.stepCount)
      chosen = Array(all.prefix(draft.stepCount))
    }
    draft.steps = []
    draft.nextId = 0
    draft.nudgeDismissed = []
    forgetNudges()
    draft.fromAI = false
    draft.mixedAI = false
    draft.madeLine = made
    draft.switchedTo = nil
    draft.aiClass = nil
    draft.reusedFromClass = nil
    draft.suggested = true
    for text in chosen { append(text) }
    draft.stage = .editor
    persist()
    return true
  }

  // MARK: "Not quite? Switch to:" (../../design/no-ai-steps-v2.md)

  @ObservationIgnored private var shortCache: (key: [String], made: ShortSteps?)?

  private func shortSteps() -> ShortSteps? {
    let text = PastedText.clean(draft.text)
    let key = [text, draft.kindId, String(draft.stepCount), draft.switchedTo ?? ""]
    if let shortCache, shortCache.key == key { return shortCache.made }
    let made = stepMaker.short(
      from: text, kindId: draft.kindId, count: draft.stepCount, switchedTo: draft.switchedTo)
    shortCache = (key, made)
    return made
  }

  private func shown(_ made: ShortSteps) -> [String] {
    made.steps.prefix(made.show).map { Text.cut($0, to: content.limits.stepLength) }
  }

  /// The kinds of work to offer instead, for steps made from a few words with no AI. Empty as soon
  /// as the student changes a step, so a tap can never replace something they wrote.
  public var switchChoices: [SwitchChoice] {
    guard draft.stage == .editor, draft.madeLine != nil, !draft.fromAI, let made = shortSteps(),
      draft.steps.map(\.text) == shown(made), draft.steps.allSatisfy({ $0.doneLine.isEmpty })
    else { return [] }
    return made.choices
  }

  /// Makes the steps again for another kind of work.
  public func switchKind(to id: String) {
    guard switchChoices.contains(where: { $0.id == id }) else { return }
    let before = draft.switchedTo
    draft.switchedTo = id
    guard let made = shortSteps() else {
      draft.switchedTo = before
      return
    }
    draft.steps = []
    draft.nudgeDismissed = []
    forgetNudges()
    draft.madeLine = made.line
    for text in shown(made) { append(text) }
    persist()
  }

  // MARK: The trusted-adult line with no AI (../../design/distress-check.md)

  /// The note on screen is, or starts with, the trusted-adult line, so it is shown clearly.
  public var noteIsForAdult: Bool { aiNote?.hasPrefix(content.safety.line) == true }

  /// The words the line was already shown for. Memory only.
  @ObservationIgnored private var adultShownFor: String?

  /// The trusted-adult line for what is typed, or nil. A long paste is mostly the teacher's words,
  /// so only the serious ones count there.
  private var adultLine: String? {
    let text = draft.text
    let heard = Distress.heard(in: text)
    return heard == .serious || (heard == .strained && Distress.isBrief(text))
      ? content.safety.line : nil
  }

  /// The student's own few words sound serious: the line comes first, with no steps, nothing sent
  /// and nothing kept on the phone. A second tap goes on, because the words may belong to the
  /// assignment.
  private func stopsForAdultLine() -> Bool {
    guard Distress.heard(in: draft.text) == .serious, Distress.isBrief(draft.text),
      adultShownFor != draft.text
    else { return false }
    adultShownFor = draft.text
    workChoice = nil
    aiNote = "\(content.safety.line) \(Words.adultGoOn)"
    try? store.save(Draft.empty)
    return true
  }

  /// The student said which kind of work they are doing.
  public func chooseWork(_ option: String) {
    guard let workChoice, workChoice.options.contains(option) else { return }
    makeSuggested(pick: option)
  }

  /// "Suggest some to start": the AI's steps when it is on and they pass every check, otherwise the
  /// starter steps. Either way the steps open in the editor, never on the work screen.
  public func suggest() async {
    guard hasAssignmentText else {
      showEmptyNote = true
      return
    }
    guard !thinking else { return }
    aiNote = nil
    if stopsForAdultLine() { return }
    let adult = adultLine
    guard useAI(), let coach, coach.isAvailable else {
      makeSuggested()
      aiNote = adult
      return
    }
    thinking = true
    aiRun += 1
    let run = aiRun
    let asked = draft
    let kindLabel = content.kinds.first { $0.id == draft.kindId }?.label ?? "Something else"
    let course = draft.course
    let lines = recordLines(course)
    let outcome = await coach.suggest(
      assignment: PastedText.clean(draft.text), kindLabel: kindLabel, count: draft.stepCount,
      facts: lines.map { CoachText.fact($0.kind.rawValue, $0.text, content: content) },
      about: aboutWork())
    guard run == aiRun else { return }  // Delete everything, or a newer request
    thinking = false
    // The student may have typed steps, gone back to theirs, or changed the assignment while the AI
    // was thinking. What they did stays, and the reply is not used.
    guard draft.stage == asked.stage, draft.text == asked.text, draft.steps == asked.steps else {
      if case .trustedAdult = outcome {
        aiNote = content.safety.line
      } else if draft.stage == .assignment, !draft.text.isEmpty, draft.text != asked.text {
        aiNote = Words.stoppedForChange
      }
      return
    }
    switch outcome {
    case .steps(let steps):
      // The label names a class only when that class's kept steps were sent and AI steps are used.
      if importSteps(steps, kindId: draft.kindId) {
        draft.aiClass = lines.contains { $0.kind == .course } ? course : nil
        persist()
        aiNote = adult
      }
    case .trustedAdult:
      // The words are not kept, and no steps are made. The fixed line is shown.
      setText("")
      aiNote = content.safety.line
    case .fallback(let reason):
      makeSuggested()
      let fallback = reason == .unavailable ? nil : Words.coachFallback
      let notes = [adult, fallback].compactMap { $0 }
      aiNote = notes.isEmpty ? nil : notes.joined(separator: " ")
    }
  }

  /// "Give me an idea": one possible next step, never the whole list. With no AI, or when the
  /// AI's idea is not usable, it is the next starter step the student does not have yet.
  public func giveIdea() async {
    guard !thinking else { return }
    aiNote = nil
    let kindLabel = content.kinds.first { $0.id == draft.kindId }?.label ?? "Something else"
    let have = draft.steps.map { Text.trimmed($0.text) }
    if useAI(), let coach, coach.isAvailable {
      thinking = true
      aiRun += 1
      let run = aiRun
      let asked = draft
      let lines = recordLines(draft.course)
      let outcome = await coach.idea(
        assignment: PastedText.clean(draft.text), kindLabel: kindLabel, stepsSoFar: have,
        facts: lines.map { CoachText.fact($0.kind.rawValue, $0.text, content: content) },
        about: aboutWork())
      guard run == aiRun else { return }
      thinking = false
      // An idea for another assignment or another screen is not shown.
      guard draft.stage == asked.stage, draft.text == asked.text else {
        if case .trustedAdult = outcome { aiNote = content.safety.line }
        return
      }
      switch outcome {
      case .idea(let text):
        idea = Idea(text: text, fromAI: true)
        return
      case .trustedAdult:
        aiNote = content.safety.line
        return
      case .fallback:
        break
      }
    }
    let text = PastedText.clean(draft.text)
    var starter = StarterSteps.steps(for: draft.kindId, pastedText: text, in: content)
    let made = stepMaker.make(from: text, kindId: draft.kindId, count: draft.stepCount, pick: nil)
    if case .steps(let steps, _, _) = made {
      starter = steps.map { Text.cut($0, to: content.limits.stepLength) } + starter
    }
    let lowered = Set(have.map { $0.lowercased() })
    idea = starter.first { !lowered.contains($0.lowercased()) }.map {
      Idea(text: $0, fromAI: false)
    }
    if idea == nil { aiNote = Words.ideaNone }
  }

  /// The student took the idea: it becomes the next step they said.
  public func useIdea() {
    guard let idea else { return }
    self.idea = nil
    if addSaid(idea.text) {
      draft.suggested = true
      if idea.fromAI {
        if !draft.fromAI { draft.mixedAI = true }
        draft.fromAI = true
      }
    }
    persist()
  }

  public func dismissIdea() {
    idea = nil
  }

  /// Steps from the AI (or from a chat) open in the editor with the AI label, never on the work
  /// screen. The kind is kept if it is one of ours.
  @discardableResult
  public func importSteps(_ texts: [String], kindId: String?) -> Bool {
    let limit = content.limits.stepLength
    let chosen = texts.map { Text.trimmed(Text.cut($0, to: limit)) }.filter { !$0.isEmpty }
      .prefix(content.limits.savedSteps)
    guard !chosen.isEmpty else { return false }
    draft.steps = []
    draft.nextId = 0
    draft.nudgeDismissed = []
    forgetNudges()
    for text in chosen { append(text) }
    if let kindId, content.kinds.contains(where: { $0.id == kindId }) { draft.kindId = kindId }
    draft.fromAI = true
    draft.mixedAI = false
    draft.madeLine = nil
    draft.aiClass = nil
    draft.reusedFromClass = nil
    draft.suggested = true
    draft.stage = .editor
    persist()
    return true
  }

  /// "I'll say my steps": one small step at a time.
  @discardableResult
  public func beginSaying() -> Bool {
    guard hasAssignmentText else {
      showEmptyNote = true
      return false
    }
    draft.steps = []
    draft.nextId = 0
    draft.nudgeDismissed = []
    forgetNudges()
    draft.fromAI = false
    draft.mixedAI = false
    draft.aiClass = nil
    draft.suggested = false
    draft.reusedFromClass = nil
    draft.madeLine = nil
    idea = nil
    workChoice = nil
    if let adultLine { aiNote = adultLine }
    draft.stage = .saying
    showEmptyNote = false
    persist()
    return true
  }

  /// Adds one said step. Blank words add nothing.
  @discardableResult
  public func addSaid(_ words: String) -> Bool {
    let text = Text.trimmed(Text.cut(words, to: content.limits.stepLength))
    guard !text.isEmpty, draft.steps.count < content.limits.savedSteps else { return false }
    append(text)
    persist()
    return true
  }

  /// "That's all": goes to the editor, but only when there is at least one step.
  @discardableResult
  public func thatsAll() -> Bool {
    guard draft.steps.contains(where: { !Text.trimmed($0.text).isEmpty }) else { return false }
    draft.stage = .editor
    persist()
    return true
  }

  /// Back one level. The steps already made stay in the draft, so nothing is lost.
  public func backToAssignment() {
    draft.stage = .assignment
    // The steps are not in the editor any more; the day is set again when they next reach it.
    draft.plannedOn = nil
    persist()
  }

  /// There are steps in the draft that making new ones would replace.
  public var wouldReplaceSteps: Bool {
    draft.steps.contains { !Text.trimmed($0.text).isEmpty }
  }

  /// Goes back to the steps already made. Does nothing when there are none.
  @discardableResult
  public func backToEditor() -> Bool {
    guard wouldReplaceSteps else { return false }
    draft.stage = .editor
    persist()
    return true
  }

  // MARK: Editor

  public func setStepText(_ id: Int, _ words: String) {
    guard let index = index(of: id) else { return }
    draft.steps[index].text = Text.cut(words, to: content.limits.stepLength)
    persist()
  }

  public func setDoneLine(_ id: Int, _ words: String) {
    guard let index = index(of: id) else { return }
    draft.steps[index].doneLine = Text.cut(words, to: content.limits.stepLength)
    persist()
  }

  @discardableResult
  public func addStep(_ words: String = "") -> Int? {
    guard draft.steps.count < content.limits.savedSteps else { return nil }
    let id = append(Text.cut(words, to: content.limits.stepLength))
    persist()
    return id
  }

  public func delete(at offsets: IndexSet) {
    let doomed = Set(offsets)
    draft.steps = draft.steps.enumerated().filter { !doomed.contains($0.offset) }.map(\.element)
    persist()
  }

  public func delete(_ id: Int) {
    draft.steps.removeAll { $0.id == id }
    persist()
  }

  public func move(from source: IndexSet, to destination: Int) {
    let moving = source.sorted().compactMap {
      draft.steps.indices.contains($0) ? draft.steps[$0] : nil
    }
    var rest = draft.steps.enumerated().filter { !source.contains($0.offset) }.map(\.element)
    let shift = source.filter { $0 < destination }.count
    let at = min(max(destination - shift, 0), rest.count)
    rest.insert(contentsOf: moving, at: at)
    draft.steps = rest
    persist()
  }

  /// Joins a step with the one after it.
  @discardableResult
  public func joinWithNext(_ id: Int) -> Bool {
    guard let index = index(of: id), index + 1 < draft.steps.count else { return false }
    let joined =
      Text.trimmed(draft.steps[index].text) + " " + Text.trimmed(draft.steps[index + 1].text)
    draft.steps[index].text = Text.cut(Text.trimmed(joined), to: content.limits.stepLength)
    draft.steps.remove(at: index + 1)
    persist()
    return true
  }

  /// Splits a step in two: at " and " if it has one, otherwise near the middle at a space.
  @discardableResult
  public func split(_ id: Int) -> Bool {
    guard let index = index(of: id), draft.steps.count < content.limits.savedSteps else {
      return false
    }
    let text = Text.trimmed(draft.steps[index].text)
    guard let parts = Self.splitParts(text) else { return false }
    nudgeQuestions[id] = nil
    draft.steps[index].text = parts.0
    let newId = draft.nextId
    draft.nextId += 1
    draft.steps.insert(DraftStep(id: newId, text: parts.1), at: index + 1)
    persist()
    return true
  }

  /// The gentle nudge: the step has " and " in it, or is long. Not shown again after No.
  public func looksLikeTwo(_ id: Int) -> Bool {
    guard let step = draft.steps.first(where: { $0.id == id }),
      !draft.nudgeDismissed.contains(id),
      // The app's own starter steps are never flagged, only what the student writes or edits.
      !ownStepTexts.contains(Text.trimmed(step.text))
    else { return false }
    return Self.splitParts(Text.trimmed(step.text)) != nil
      && (Self.andRange(in: step.text) != nil || step.text.count > 90)
  }

  /// The exact words of the app's own steps: every kind's starter steps and the two-minute step.
  private var ownStepTexts: Set<String> {
    Set(content.kinds.flatMap(\.starterSteps).map { Text.trimmed($0) } + [content.twoMinuteStep])
  }

  /// The AI's question for this step in place of the fixed nudge line, while the text is unchanged.
  public func nudgeQuestion(for id: Int) -> String? {
    guard let stored = nudgeQuestions[id], let index = index(of: id),
      Text.trimmed(draft.steps[index].text) == stored.text
    else { return nil }
    return stored.question
  }

  /// The Ask me a question link shows when the nudge shows, the AI is on, and this step was not
  /// asked about yet.
  public func canAskNudge(_ id: Int) -> Bool {
    nudgeMove?.isAvailable == true && looksLikeTwo(id) && !nudgeAsked.contains(id)
  }

  /// Asks the AI for one question about whether to split this step. Nothing changes the step. A
  /// refusal, NOTHING or a question that fails the checks leaves the fixed line.
  public func askNudge(_ id: Int) async {
    guard let nudgeMove, canAskNudge(id), let at = index(of: id) else { return }
    nudgeAsked.insert(id)
    let asked = Text.trimmed(draft.steps[at].text)
    let epoch = nudgeEpoch
    let fact = CoachText.fact(content.coach.facts.step, asked, content: content)
    let outcome = await nudgeMove.run(
      moveKey: "splitNudge", facts: [fact], shape: .question, source: asked)
    // The safety line is shown even if the student has moved on from this step.
    if outcome == .trustedAdult { aiNote = content.safety.line }
    guard epoch == nudgeEpoch, let now = index(of: id),
      Text.trimmed(draft.steps[now].text) == asked, looksLikeTwo(id)
    else { return }
    if case .line(let line) = outcome { nudgeQuestions[id] = (asked, line) }
  }

  private func forgetNudges() {
    nudgeAsked = []
    nudgeQuestions = [:]
    reviewDismissed = []
    ratedNudges = []
    requirementsCheck = nil
    nudgeEpoch += 1
  }

  /// The quiet review question for one step, or nil. The split nudge takes precedence, so a step
  /// never shows two questions, and a step the student said No to splitting gets none.
  public func reviewNote(for id: Int) -> StepNote? {
    guard !reviewDismissed.contains(id), !looksLikeTwo(id), !draft.nudgeDismissed.contains(id),
      let step = draft.steps.first(where: { $0.id == id })
    else { return nil }
    return StepReview.note(for: step.text, in: content)
  }

  /// Only the AI's question can be rated, once. The fixed line has nothing to rate.
  public func canRateNudge(_ id: Int) -> Bool {
    nudgeQuestion(for: id) != nil && !ratedNudges.contains(id)
  }

  public func nudgeRated(_ id: Int) -> Bool { ratedNudges.contains(id) }

  public func rateNudge(_ id: Int, _ rating: FeedbackRating) {
    guard canRateNudge(id) else { return }
    ratedNudges.insert(id)
    onFeedback?("splitNudge", rating)
  }

  /// The check's result for the assignment as it is now, or nil when none or when the text changed.
  public var requirementsResult: RequirementsCheck? {
    guard coach?.isAvailable == true, let check = requirementsCheck,
      check.assignment == PastedText.clean(draft.text)
    else {
      return nil
    }
    return check.result
  }

  /// Requirements from the last check that no step covers yet. Recomputed from the steps as they
  /// change, so it needs no new tap. Nil unless the check found lines.
  public var uncoveredRequirements: [String]? {
    guard case .lines(let lines)? = requirementsResult else { return nil }
    return StepReview.uncovered(lines, steps: draft.steps.map(\.text), in: content)
  }

  /// The check button shows only with an AI, some assignment text, and no check already running.
  public var canCheckRequirements: Bool {
    coach?.isAvailable == true && hasAssignmentText && !checkingRequirements
  }

  /// Asks the AI for the assignment's requirements, once per tap. A safety stop shows the line.
  public func checkRequirements() async {
    guard canCheckRequirements, let coach else { return }
    checkingRequirements = true
    defer { checkingRequirements = false }
    let assignment = PastedText.clean(draft.text)
    let outcome = await coach.requirements(assignment: assignment)
    // The safety line is shown even if the student has changed the assignment meanwhile.
    if outcome == .trustedAdult { aiNote = content.safety.line }
    guard assignment == PastedText.clean(draft.text) else { return }
    switch outcome {
    case .found(let lines):
      requirementsCheck = (assignment, lines.isEmpty ? .nothing : .lines(lines))
    case .unclear:
      requirementsCheck = (assignment, .unclear)
    case .trustedAdult:
      break
    case .unavailable:
      requirementsCheck = nil
    }
  }

  /// Skip: hide the review question for this step until the editor is reset. Nothing is saved.
  public func dismissReview(_ id: Int) {
    reviewDismissed.insert(id)
  }

  /// Whether the Split button can split this step: there is room for one more step and the text
  /// has a split point. Mirrors `split`.
  public func canSplit(_ id: Int) -> Bool {
    guard let step = draft.steps.first(where: { $0.id == id }),
      draft.steps.count < content.limits.savedSteps
    else { return false }
    return Self.splitParts(Text.trimmed(step.text)) != nil
  }

  /// The answer No: the step stays as it is and the nudge does not come back.
  public func dismissNudge(_ id: Int) {
    nudgeQuestions[id] = nil
    guard !draft.nudgeDismissed.contains(id) else { return }
    draft.nudgeDismissed.append(id)
    persist()
  }

  public var hasGetReady: Bool { draft.steps.first?.text == Words.getReadyStep }
  public var hasPutAway: Bool { draft.steps.last?.text == Words.putAwayStep }

  public func addGetReady() {
    guard !hasGetReady, draft.steps.count < content.limits.savedSteps else { return }
    let id = draft.nextId
    draft.nextId += 1
    draft.steps.insert(DraftStep(id: id, text: Words.getReadyStep), at: 0)
    persist()
  }

  public func addPutAway() {
    guard !hasPutAway else { return }
    addStep(Words.putAwayStep)
  }

  // MARK: Start

  public var canStart: Bool {
    draft.stage == .editor && draft.steps.contains { !Text.trimmed($0.text).isEmpty }
  }

  /// Turns the editor's steps into the work. Only works from the editor, so starter steps can never
  /// reach the work screen without being shown. A second call does nothing.
  @discardableResult
  /// The day the steps reached the editor, unless the draft has sat for a month or more: then the
  /// assignment is counted from today, so What I did still shows what is being worked on.
  private func freshPlanDate() -> Date {
    guard let planned = draft.plannedOn,
      clock.now.timeIntervalSince(planned) <= Double(WhatIDid.days) * 86_400
    else { return clock.now }
    return planned
  }

  public func start() -> Bool {
    guard canStart else { return false }
    var texts: [String] = []
    var lines: [String: String] = [:]
    for step in draft.steps {
      let text = Text.trimmed(step.text)
      guard !text.isEmpty else { continue }
      let line = Text.trimmed(step.doneLine)
      if !line.isEmpty { lines[String(texts.count)] = line }
      texts.append(text)
    }
    let saved = SavedWork(
      work: Work(texts: texts), kindId: draft.kindId, savedOn: clock.now, doneLines: lines,
      course: draft.course, plannedOn: freshPlanDate(), suggested: draft.suggested,
      assignment: PastedText.clean(draft.text))
    do {
      try store.save(saved)
    } catch {
      saveNote = Words.couldNotSave
      return false
    }
    draft = .empty
    kindPicked = false
    forgetNudges()
    persist()
    onStart(saved)
    return true
  }

  // MARK: Helpers

  @discardableResult
  private func append(_ text: String) -> Int {
    let id = draft.nextId
    draft.nextId += 1
    draft.steps.append(DraftStep(id: id, text: text))
    return id
  }

  private func index(of id: Int) -> Int? {
    draft.steps.firstIndex { $0.id == id }
  }

  private func persist() {
    // The day the steps first reached the editor, for What I did. Set once.
    if draft.stage == .editor, draft.plannedOn == nil { draft.plannedOn = clock.now }
    do {
      try store.save(draft)
      saveNote = nil
    } catch {
      saveNote = Words.couldNotSave
    }
  }

  private static func andRange(in text: String) -> Range<String.Index>? {
    text.range(of: " and ", options: .caseInsensitive)
  }

  /// Two non-empty halves, or nil when the step cannot be split.
  static func splitParts(_ text: String) -> (String, String)? {
    if let range = andRange(in: text) {
      let first = Text.trimmed(String(text[..<range.lowerBound]))
      let second = Text.trimmed(String(text[range.upperBound...]))
      if !first.isEmpty, !second.isEmpty { return (first, second) }
    }
    let spaces = text.indices.filter { text[$0] == " " }
    guard !spaces.isEmpty else { return nil }
    let middle = text.index(text.startIndex, offsetBy: text.count / 2)
    let best = spaces.min {
      text.distance(from: middle, to: $0).magnitude < text.distance(from: middle, to: $1).magnitude
    }!
    let first = Text.trimmed(String(text[..<best]))
    let second = Text.trimmed(String(text[best...]))
    return first.isEmpty || second.isEmpty ? nil : (first, second)
  }
}

/// What "Check my steps against the assignment" found.
public enum RequirementsCheck: Equatable, Sendable {
  case lines([String])
  case nothing
  case unclear
}
