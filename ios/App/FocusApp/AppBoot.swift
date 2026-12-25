import FocusKit
import Foundation

/// Opens the saved data and the shared content. Kept apart from the views.
@MainActor
enum AppBoot {
  /// Launch arguments used only by the UI tests.
  static let freshArgument = "-focus-fresh-data"
  /// A phone with no AI, no microphone and no voice, whatever the simulator has.
  static let noAIArgument = "-focus-no-ai"
  static let fakeAIArgument = "-focus-fake-ai"
  static let fakeAIDistressArgument = "-focus-fake-ai-distress"
  /// A fake AI whose every reply is one short question, for the coaching-move UI tests.
  static let fakeAIQuestionArgument = "-focus-fake-ai-question"
  /// The same, with a yes or no question (the split nudge asks one).
  static let fakeAIYesNoArgument = "-focus-fake-ai-yesno"
  static let fakeAIRequirementsArgument = "-focus-fake-ai-requirements"
  static let fakeAITidyArgument = "-focus-fake-ai-tidy"
  static let fakeAIFollowUpArgument = "-focus-fake-ai-followup"
  static let fakeAIReflectionArgument = "-focus-fake-ai-reflection"
  /// The weekly look-back card is due now (the last one was eight days ago).
  static let reflectionDueArgument = "-focus-reflection-due"

  /// UI tests keep the plain starter steps unless they ask for the step maker.
  static let stepMakerArgument = "-focus-step-maker"

  static func make() -> AppModel? {
    guard let model = build() else { return nil }
    if CommandLine.arguments.contains(reflectionDueArgument) {
      model.updateSettings { $0.lastReflectionHandled = Date().addingTimeInterval(-8 * 86_400) }
    }
    return model
  }

  private static func build() -> AppModel? {
    guard let content = try? Content.bundled() else { return nil }
    let folder = dataFolder()
    let store = FileStore(folder: folder, limits: content.limits)
    let fresh = CommandLine.arguments.contains(freshArgument)
    // UI tests never touch the real Keychain or the network.
    let keys: any KeyStore = fresh ? FakeKeyStore() : KeychainKeyStore()
    let transport: any HTTPTransport = fresh ? FakeHTTPTransport() : LiveHTTPTransport()
    let backup = FolderBackupFlag(folder: folder)
    let stepMaker = makeStepMaker(fresh: fresh)
    if var fake = fakeServices() {
      fake.keys = keys
      fake.transport = transport
      fake.backup = backup
      fake.stepMaker = stepMaker
      return AppModel(content: content, store: store, services: fake)
    }
    if CommandLine.arguments.contains(noAIArgument) {
      let none = Services(
        keys: keys, transport: transport, backup: backup, stepMaker: stepMaker)
      return AppModel(content: content, store: store, services: none)
    }
    if #available(iOS 26.0, *) {
      let services = Services(
        speechInput: AppleSpeechInput(), speechOutput: AppleSpeechOutput(),
        headphones: AppleHeadphones(), languageModel: AppleLanguageModel(), keys: keys,
        transport: transport, backup: backup, stepMaker: stepMaker)
      return AppModel(content: content, store: store, services: services)
    }
    // iOS 18 to 25: Apple's on-device model and dictation do not exist. The app runs with no AI
    // and no dictation (D5); read-aloud, the Keychain, the student's own AI service and the backup
    // flag work as on iOS 26.
    let older = Services(
      speechOutput: AppleSpeechOutput(), headphones: AppleHeadphones(),
      languageModel: UnavailableLanguageModel(reason: .deviceNotEligible), keys: keys,
      transport: transport, backup: backup, stepMaker: stepMaker)
    return AppModel(content: content, store: store, services: older)
  }

  /// The step maker the web app uses too. Without it the app has the plain starter steps.
  private static func makeStepMaker(fresh: Bool) -> any StepMaking {
    if fresh, !CommandLine.arguments.contains(stepMakerArgument) { return NoStepMaker() }
    if let maker = ScriptStepMaker() { return maker }
    return NoStepMaker()
  }

  /// Used only by the UI tests: a scripted AI, so the chat can be driven without Apple's model.
  private static func fakeServices() -> Services? {
    let arguments = CommandLine.arguments
    guard
      arguments.contains(fakeAIArgument) || arguments.contains(fakeAIDistressArgument)
        || arguments.contains(fakeAIQuestionArgument) || arguments.contains(fakeAIYesNoArgument)
        || arguments.contains(fakeAIRequirementsArgument) || arguments.contains(fakeAITidyArgument)
        || arguments.contains(fakeAIFollowUpArgument)
        || arguments.contains(fakeAIReflectionArgument)
    else {
      return nil
    }
    let model = FakeLanguageModel()
    if arguments.contains(fakeAIDistressArgument) {
      model.enqueue(.init(["TRUSTED_ADULT"]))
    } else if arguments.contains(fakeAIYesNoArgument) {
      model.enqueue(.init(["Is that one job or two?"]))
    } else if arguments.contains(fakeAIRequirementsArgument) {
      model.enqueue(.init(["Include a graph of your data"]))
    } else if arguments.contains(fakeAIReflectionArgument) {
      model.enqueue(
        .init(["You said talking it through helped. Would you like to try that again next week?"]))
    } else if arguments.contains(fakeAIFollowUpArgument) {
      model.enqueue(.init(["Would you like to try 5 minutes next time?"]))
    } else if arguments.contains(fakeAITidyArgument) {
      model.enqueue(
        .init(["Could you tell me what the prompt is asking, since I tried to read the prompt?"]))
    } else if arguments.contains(fakeAIQuestionArgument) {
      model.enqueue(.init(["Which part would you do first?"]))
    } else {
      model.enqueue(
        .init([
          "Let's start small. Here is a plan.\n1. Read the question\n2. Underline the verb\n3. Write one line"
        ]
        ))
    }
    return Services(languageModel: model)
  }

  /// The app's own private folder. For UI tests a new empty folder is used each launch.
  private static func dataFolder() -> URL {
    let manager = FileManager.default
    if CommandLine.arguments.contains(freshArgument) {
      return manager.temporaryDirectory.appendingPathComponent("focus-ui-\(UUID().uuidString)")
    }
    let base =
      (try? manager.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? manager.temporaryDirectory
    let folder = base.appendingPathComponent("FocusData", isDirectory: true)
    try? manager.createDirectory(at: folder, withIntermediateDirectories: true)
    // Whether the folder is in the phone's backup follows the student's switch (set by AppModel).
    return folder
  }
}
