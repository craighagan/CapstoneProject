import Foundation

/// What Talk may know about the saved assignment (TALK1). One gate for every caller: the assignment
/// and class are returned only when the student turned the switch on and the phone holds a saved
/// assignment. `exists` is true whenever a saved assignment is there, so Talk can offer to share it.
public struct AssignmentContext: Equatable, Sendable {
  /// The cleaned, cut assignment text, or empty when it must not be sent.
  public var assignment: String
  /// The class label, cleaned, only together with the assignment.
  public var className: String
  /// The saved assignment's kind label, for a chat that has no kind of its own.
  public var kindLabel: String?
  /// A saved assignment is on this phone, whether or not it may be sent.
  public var exists: Bool
  /// The first words of the saved assignment, so the student knows which one is meant.
  public var preview: String

  public static let none = AssignmentContext(
    assignment: "", className: "", kindLabel: nil, exists: false, preview: "")

  public static func current(saved: SavedWork?, settings: Settings, content: Content)
    -> AssignmentContext
  {
    guard let saved else { return .none }
    let text = Guide.clean(Text.cut(saved.assignment, to: SavedWork.assignmentLimit))
    guard !text.isEmpty else { return .none }
    let preview = Text.cut(text, to: 40)
    guard settings.shareAssignmentInTalk else {
      return AssignmentContext(
        assignment: "", className: "", kindLabel: nil, exists: true, preview: preview)
    }
    let kind = content.kinds.first { $0.id == saved.kindId }?.label
    return AssignmentContext(
      assignment: text, className: Guide.clean(saved.course ?? ""), kindLabel: kind, exists: true,
      preview: preview)
  }
}
