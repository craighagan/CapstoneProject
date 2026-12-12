import XCTest

@MainActor
final class TalkAssignmentUITests: XCTestCase {
  override func setUp() {
    continueAfterFailure = false
  }

  /// After Start, Talk offers to share the assignment; one tap shares it; Stop sharing stops it for
  /// this chat. The Me switch shows the same setting.
  func testTalkOffersToShareTheAssignmentAndStopSharingStopsIt() {
    let app = XCUIApplication.launchedPastWelcome()
    app.startSteps(["Write one line"], assignment: "An essay about courage")
    app.buttons["leave-step"].tap()
    app.tab("Talk").tap()
    let offer = app.staticTexts["talk-assignment-offer"]
    XCTAssertTrue(offer.waitForExistence(timeout: 5))
    XCTAssertFalse(app.staticTexts["talk-about-assignment"].exists)
    app.buttons["talk-assignment-share"].tap()
    let line = app.staticTexts["talk-about-assignment"]
    XCTAssertTrue(line.waitForExistence(timeout: 5))
    XCTAssertTrue(line.label.contains("An essay about courage"))
    app.buttons["talk-assignment-stop"].tap()
    XCTAssertFalse(app.staticTexts["talk-about-assignment"].exists)
    XCTAssertFalse(app.staticTexts["talk-assignment-offer"].exists)
  }

  /// The Me switch is off at first and can be turned on.
  func testTheMeSwitchIsOffAtFirst() {
    let app = XCUIApplication.launchedPastWelcome()
    app.openMe("me-row-ai-style")
    let toggle = app.switches["share-assignment"]
    app.scrollTo(toggle)
    XCTAssertEqual(toggle.value as? String, "0")
    toggle.switches.firstMatch.tap()
    XCTAssertEqual(toggle.value as? String, "1")
  }
}
