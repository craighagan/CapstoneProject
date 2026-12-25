import XCTest

/// Steps made from the assignment itself (design/slices/STEPS1-step-maker.md).
@MainActor
final class StepMakerUITests: XCTestCase {
  override func setUp() {
    continueAfterFailure = false
  }

  private func suggest(_ words: String) -> XCUIApplication {
    let app = XCUIApplication.launchedPastWelcome(extra: ["-focus-step-maker"])
    let box = app.textViews["assignment-text"]
    box.tap()
    box.typeText(words)
    app.putKeyboardAway()
    app.buttons["suggest-steps"].tap()
    return app
  }

  func testAssignmentGivesItsOwnSteps() {
    let app = suggest("Read chapter 4 and answer the questions")
    XCTAssertTrue(app.element("editor-screen").waitForExistence(timeout: 5))
    XCTAssertTrue(app.element("starter-label").exists)
  }

  func testTheAISwitchShowsOnlyWithAnAI() {
    let none = XCUIApplication.launchedPastWelcome()
    XCTAssertTrue(none.buttons["suggest-steps"].waitForExistence(timeout: 5))
    XCTAssertFalse(none.switches["use-ai-switch"].exists)

    let app = XCUIApplication()
    app.launchArguments = ["-focus-fresh-data", "-focus-fake-ai"]
    app.launch()
    app.buttons["welcome-start"].tap()
    XCTAssertTrue(app.switches["use-ai-switch"].waitForExistence(timeout: 5))
  }

  func testTwoKindsOfWorkAskWhichOne() {
    let app = suggest("Make a poster or a short video about the water cycle")
    let video = app.buttons["work-choice-Short video"]
    XCTAssertTrue(video.waitForExistence(timeout: 5))
    XCTAssertFalse(app.element("editor-screen").exists)
    video.tap()
    XCTAssertTrue(app.element("editor-screen").waitForExistence(timeout: 5))
  }
}
