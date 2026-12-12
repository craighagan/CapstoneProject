import Foundation
import Testing

@testable import FocusKit

/// KEY1: copy a key to a second service, only for exactly the same scheme, host and port.
@MainActor
@Suite struct KeyReuseTests {
  let content: Content
  let store: MemoryStore
  let keys = FakeKeyStore()
  let transport = FakeHTTPTransport()
  let phone = FakeLanguageModel()
  static let google = "https://generativelanguage.googleapis.com/v1beta/openai/"

  init() throws {
    content = try loadContent()
    store = MemoryStore(limits: content.limits)
  }

  private func app() -> AppModel {
    AppModel(
      content: content, store: store, clock: FakeClock(),
      services: Services(languageModel: phone, keys: keys, transport: transport))
  }

  @discardableResult
  private func add(
    _ a: AppModel, _ label: String, _ address: String = google, key: String = "KEY-SECRET-1",
    reuse: String? = nil
  ) -> OwnAIModel.SaveResult {
    a.ownAI.noteDisclosureShown()
    return a.ownAI.save(
      id: nil, label: label, endpoint: address, modelId: "m", key: key, thinking: .standard,
      reuseKeyFrom: reuse)
  }

  private func id(_ result: OwnAIModel.SaveResult) -> String {
    if case .saved(let id) = result { return id }
    Issue.record("not saved: \(result)")
    return ""
  }

  // MARK: Who may offer a key

  @Test func onlyTheSameSchemeHostAndPortOffersItsKey() {
    let a = app()
    _ = add(a, "Gemma")
    let same = a.ownAI.reusableKeySources(forEndpoint: Self.google + "x", excluding: nil)
    #expect(same.map(\.label) == ["Gemma"])
    for other in [
      "http://generativelanguage.googleapis.com/v1beta/openai/",
      "https://generativelanguage.googleapis.com:8443/v1beta/openai/",
      "https://generativelanguage.googleapis.com.example.org/v1/",
      "https://user:pw@generativelanguage.googleapis.com/v1/",
      "https://api.example.com/v1", "not an address", "",
    ] {
      #expect(
        a.ownAI.reusableKeySources(forEndpoint: other, excluding: nil).isEmpty, "\(other)")
    }
  }

  @Test func aServiceWithNoKeyOrTheServiceBeingEditedIsNeverASource() {
    let a = app()
    let one = id(add(a, "Gemma"))
    _ = add(a, "NoKey", Self.google, key: "")
    #expect(a.ownAI.reusableKeySources(forEndpoint: Self.google, excluding: nil).count == 1)
    #expect(a.ownAI.reusableKeySources(forEndpoint: Self.google, excluding: one).isEmpty)
  }

  // MARK: Copying

  @Test func theKeyIsCopiedUnderTheNewServiceAndNotShownAnywhere() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: "", reuse: gemma))
    let first = a.ownAI.service(id: gemma)!
    let second = a.ownAI.service(id: gemini)!
    #expect(keys.read(account: second.keyAccount) == "KEY-SECRET-1")
    #expect(keys.read(account: first.keyAccount) == "KEY-SECRET-1")
    #expect(first.keyAccount != second.keyAccount)
    #expect(a.ownAI.status(second) == Words.ownAIStatusReady)
    let saved = store.fileNames.compactMap { store.rawRead($0) }
      .map { String(decoding: $0, as: UTF8.self) }.joined()
    #expect(!saved.contains("KEY-SECRET-1"))
  }

  @Test func aTypedKeyWinsOverAKeyToCopy() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let other = id(add(a, "Gemini", key: "TYPED-KEY", reuse: gemma))
    #expect(keys.read(account: a.ownAI.service(id: other)!.keyAccount) == "TYPED-KEY")
  }

  // MARK: The checks made again at Save

  @Test func aDifferentAddressAtSaveRefusesAndLeavesNothingBehind() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let before = keys.accounts
    let result = add(a, "Other", "https://api.example.com/v1", key: "", reuse: gemma)
    #expect(result == .reuseKeyUnavailable)
    #expect(a.ownAI.services.count == 1)
    #expect(keys.accounts == before)
    #expect(a.ownAI.line(for: result) == Words.ownAIReuseUnavailable)
  }

  @Test func aSourceThatWasRemovedOrIsUnknownRefuses() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    a.ownAI.askRemove(gemma)
    #expect(a.ownAI.confirmRemove(gemma))
    #expect(add(a, "Gemini", key: "", reuse: gemma) == .reuseKeyUnavailable)
    #expect(add(a, "Gemini", key: "", reuse: "no-such-id") == .reuseKeyUnavailable)
    #expect(a.ownAI.services.isEmpty)
  }

  @Test func aSourceWithNoKeyLeftRefuses() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    _ = keys.delete(account: a.ownAI.service(id: gemma)!.keyAccount)
    a.ownAI.refreshKeys()
    #expect(add(a, "Gemini", key: "", reuse: gemma) == .reuseKeyUnavailable)
    #expect(a.ownAI.services.count == 1)
  }

  @Test func aServiceThatAlreadyHasAKeyCannotTakeAnother() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: "OWN-KEY"))
    let result = a.ownAI.save(
      id: gemini, label: "Gemini", endpoint: Self.google, modelId: "m", key: "", thinking: .low,
      reuseKeyFrom: gemma)
    #expect(result == .reuseKeyUnavailable)
    #expect(keys.read(account: a.ownAI.service(id: gemini)!.keyAccount) == "OWN-KEY")
  }

  @Test func aServiceCannotCopyFromItself() {
    let a = app()
    let gemma = id(add(a, "Gemma", key: ""))
    let result = a.ownAI.save(
      id: gemma, label: "Gemma", endpoint: Self.google, modelId: "m", key: "", thinking: .low,
      reuseKeyFrom: gemma)
    #expect(result == .reuseKeyUnavailable)
  }

  @Test func aKeychainFailureLeavesNoHalfSavedService() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    keys.setFailing(true)
    let result = add(a, "Gemini", key: "", reuse: gemma)
    keys.setFailing(false)
    #expect(result == .keyCouldNotSave)
    #expect(a.ownAI.services.map(\.label) == ["Gemma"])
    #expect(keys.accounts.count == 1)
  }

  // MARK: After the copy

  @Test func theCopyIsIndependentOfTheSource() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: "", reuse: gemma))
    // Removing the source leaves the copy working.
    a.ownAI.askRemove(gemma)
    #expect(a.ownAI.confirmRemove(gemma))
    #expect(keys.read(account: a.ownAI.service(id: gemini)!.keyAccount) == "KEY-SECRET-1")
    // Replacing a key later does not change the other copy.
    let again = id(add(a, "Third", key: "", reuse: gemini))
    let secondAccount = a.ownAI.service(id: gemini)!.keyAccount
    #expect(keys.save("ROTATED", account: secondAccount))
    #expect(keys.read(account: a.ownAI.service(id: again)!.keyAccount) == "KEY-SECRET-1")
  }

  @Test func movingTheSourceToAnotherAddressDoesNotMoveTheCopy() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: "", reuse: gemma))
    _ = a.ownAI.save(
      id: gemma, label: "Gemma", endpoint: "https://api.example.com/v1", modelId: "m", key: "",
      thinking: .low)
    #expect(!keys.hasKey(account: a.ownAI.service(id: gemma)!.keyAccount))
    #expect(keys.hasKey(account: a.ownAI.service(id: gemini)!.keyAccount))
    #expect(a.ownAI.reusableKeySources(forEndpoint: Self.google, excluding: nil).count == 1)
  }

  @Test func theCopiedKeyOnlyEverGoesToItsOwnAddress() async throws {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: "", reuse: gemma))
    let service = a.ownAI.service(id: gemini)!
    transport.enqueueReply("ok")
    _ = await OpenAICompatibleModel(
      config: service.config, account: service.keyAccount, keys: keys, transport: transport
    ).check()
    let request = try #require(transport.requests.first)
    #expect(request.url?.host == "generativelanguage.googleapis.com")
    #expect(request.value(forHTTPHeaderField: "Authorization") == "Bearer KEY-SECRET-1")
  }

  @Test func aKeyLessServiceBeingEditedCanTakeTheKey() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: ""))
    let result = a.ownAI.save(
      id: gemini, label: "Gemini", endpoint: Self.google, modelId: "m", key: "", thinking: .low,
      reuseKeyFrom: gemma)
    #expect(result == .saved(id: gemini))
    #expect(keys.read(account: a.ownAI.service(id: gemini)!.keyAccount) == "KEY-SECRET-1")
  }

  @Test func aSourceKeyThatIsEmptyRefuses() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    #expect(keys.save("", account: a.ownAI.service(id: gemma)!.keyAccount))
    #expect(add(a, "Gemini", key: "", reuse: gemma) == .reuseKeyUnavailable)
    #expect(a.ownAI.services.count == 1)
  }

  @Test func upperCaseHostMatchesButATrailingDotDoesNot() {
    let a = app()
    _ = add(a, "Gemma")
    #expect(
      a.ownAI.reusableKeySources(
        forEndpoint: "https://GenerativeLanguage.GoogleAPIs.com/v1", excluding: nil
      ).count == 1)
    #expect(
      a.ownAI.reusableKeySources(
        forEndpoint: "https://generativelanguage.googleapis.com./v1", excluding: nil
      ).isEmpty)
  }

  @Test func removingTheCopyLeavesTheSource() {
    let a = app()
    let gemma = id(add(a, "Gemma"))
    let gemini = id(add(a, "Gemini", key: "", reuse: gemma))
    a.ownAI.askRemove(gemini)
    #expect(a.ownAI.confirmRemove(gemini))
    #expect(keys.read(account: a.ownAI.service(id: gemma)!.keyAccount) == "KEY-SECRET-1")
  }
}
