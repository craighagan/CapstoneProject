import FocusKit
import SwiftUI

/// "What's the assignment?": paste or type, pick the kind and how many steps, then choose a way
/// of making steps.
struct AssignmentView: View {
  let model: AppModel
  let planner: PlannerModel
  /// Which button asked to replace the steps already made, while the question is showing.
  @State private var replacing: Replacing?

  private enum Replacing { case suggest, say, lastTime }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Theme.Space.medium) {
        Text(Words.assignmentTitle)
          .font(Theme.Typography.big)
          .foregroundStyle(Theme.Palette.ink)
          .accessibilityAddTraits(.isHeader)
        VStack(alignment: .leading, spacing: Theme.Space.tiny) {
          Toggle(
            Words.useAIForSteps,
            isOn: Binding(
              get: { model.me.useAIForSteps }, set: { model.me.setUseAIForSteps($0) })
          )
          .font(Theme.Typography.body)
          .foregroundStyle(Theme.Palette.ink)
          .disabled(planner.thinking)
          .accessibilityIdentifier("use-ai-switch")
          Text(
            !model.me.useAIForSteps
              ? Words.stepsWithoutAI : (planner.hasAI ? Words.stepsWithAI : Words.stepsNoAIReady)
          )
          .font(Theme.Typography.small)
          .foregroundStyle(Theme.Palette.quiet)
          .accessibilityIdentifier("use-ai-note")
        }
        if model.ownAI.showsPicker, model.me.useAIForSteps {
          VStack(alignment: .leading, spacing: Theme.Space.tiny) {
            Text(Words.stepsFrom)
              .font(Theme.Typography.small)
              .foregroundStyle(Theme.Palette.quiet)
            AIChoicePicker(model: model)
          }
          .accessibilityElement(children: .contain)
          .accessibilityIdentifier("steps-from")
        }

        ZStack(alignment: .topLeading) {
          TextEditor(
            text: Binding(get: { planner.draft.text }, set: { planner.setText($0) })
          )
          .scrollContentBackground(.hidden)
          .font(Theme.Typography.body)
          .foregroundStyle(Theme.Palette.ink)
          .frame(minHeight: Theme.Space.huge * 3)
          .accessibilityLabel(Words.assignmentPlaceholder)
          .accessibilityIdentifier("assignment-text")
          if planner.draft.text.isEmpty {
            Text(Words.assignmentPlaceholder)
              .font(Theme.Typography.body)
              .foregroundStyle(Theme.Palette.quiet)
              .padding(.top, Theme.Space.small)
              .padding(.leading, Theme.Space.small)
              .allowsHitTesting(false)
              .accessibilityHidden(true)
          }
        }
        .cardStyle()

        MicButton(
          model: model,
          text: Binding(get: { planner.draft.text }, set: { planner.setText($0) }))

        if planner.draft.truncated {
          Text(Words.pasteCut).font(Theme.Typography.small).foregroundStyle(Theme.Palette.quiet)
        }

        VStack(alignment: .leading, spacing: Theme.Space.tiny) {
          Text(Words.classLabel).font(Theme.Typography.small).foregroundStyle(Theme.Palette.quiet)
          TextField(
            Words.classLabelHint,
            text: Binding(get: { planner.draft.course ?? "" }, set: { planner.setCourse($0) })
          )
          .font(Theme.Typography.body)
          .cardStyle()
          .accessibilityLabel(Words.classLabel)
          .accessibilityIdentifier("class-label")
          if let course = planner.draft.course, !planner.lastTimeSteps.isEmpty {
            Button(Words.useLastTime(course)) {
              if planner.wouldReplaceSteps {
                replacing = .lastTime
              } else {
                planner.useLastTimeSteps()
              }
            }
            .buttonStyle(LinkButtonStyle())
            .accessibilityIdentifier("use-last-time")
          }
        }

        Text(Words.kindQuestion).font(Theme.Typography.body).foregroundStyle(Theme.Palette.ink)
        if let label = planner.lookedLikeLabel {
          HStack {
            Text(Words.looksLike(label)).font(Theme.Typography.body)
              .foregroundStyle(Theme.Palette.ink)
              .accessibilityIdentifier("looks-like")
            Spacer()
            Button(Words.useThis) { planner.useLookedLikeKind() }
              .buttonStyle(LinkButtonStyle())
              .accessibilityLabel("\(Words.useThis): \(label)")
              .accessibilityIdentifier("use-looks-like")
          }
        }
        LazyVGrid(
          columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: Theme.Space.small
        ) {
          ForEach(planner.kinds, id: \.id) { kind in
            KindChip(
              label: kind.label, selected: planner.draft.kindId == kind.id,
              action: { planner.setKind(kind.id) })
          }
        }

        Text(Words.countQuestion).font(Theme.Typography.body).foregroundStyle(Theme.Palette.ink)
        Picker(
          Words.countQuestion,
          selection: Binding(get: { planner.draft.stepCount }, set: { planner.setStepCount($0) })
        ) {
          ForEach(PlannerModel.stepCounts, id: \.self) { Text(String($0)).tag($0) }
        }
        .pickerStyle(.segmented)
        .accessibilityIdentifier("step-count")

        if planner.showEmptyNote {
          Text(Words.emptyAssignment)
            .font(Theme.Typography.body)
            .foregroundStyle(Theme.Palette.clay)
            .accessibilityIdentifier("empty-note")
        }

        Button(Words.saySteps) {
          if planner.wouldReplaceSteps { replacing = .say } else { planner.beginSaying() }
        }
        .buttonStyle(MainButtonStyle())
        .accessibilityIdentifier("say-steps")
        Button(planner.thinking ? Words.coachThinking : Words.suggestSteps) {
          if planner.wouldReplaceSteps {
            replacing = .suggest
          } else {
            Task { await planner.suggest() }
          }
        }
        .buttonStyle(QuietButtonStyle())
        .disabled(planner.thinking)
        .accessibilityIdentifier("suggest-steps")
        if let note = planner.aiNote {
          Text(verbatim: note)
            .font(Theme.Typography.body)
            .foregroundStyle(Theme.Palette.ink)
            .accessibilityIdentifier("ai-note")
        }

        if let choice = planner.workChoice {
          VStack(alignment: .leading, spacing: Theme.Space.small) {
            Text(verbatim: choice.line)
              .font(Theme.Typography.body)
              .foregroundStyle(Theme.Palette.ink)
            ForEach(choice.options, id: \.self) { option in
              Button(option) { planner.chooseWork(option) }
                .buttonStyle(QuietButtonStyle())
                .accessibilityIdentifier("work-choice-\(option)")
            }
          }
          .accessibilityElement(children: .contain)
          .accessibilityIdentifier("work-choice")
        }

        if planner.wouldReplaceSteps {
          Button(Words.backToMySteps) { planner.backToEditor() }
            .buttonStyle(LinkButtonStyle())
            .accessibilityIdentifier("back-to-editor")
        }
        if model.canLeavePlanning {
          Button(Words.backToToday) { model.cancelPlanning() }
            .buttonStyle(LinkButtonStyle())
            .accessibilityIdentifier("cancel-planning")
        }
        if let note = planner.saveNote {
          Text(note).font(Theme.Typography.small).foregroundStyle(Theme.Palette.quiet)
        }
      }
      .padding(Theme.Space.medium)
    }
    .scrollDismissesKeyboard(.interactively)
    .confirmationDialog(
      Words.replaceTitle,
      isPresented: Binding(get: { replacing != nil }, set: { if !$0 { replacing = nil } }),
      titleVisibility: .visible
    ) {
      Button(Words.replaceKeep) {
        replacing = nil
        planner.backToEditor()
      }
      Button(Words.replaceGo) {
        let which = replacing
        replacing = nil
        if which == .say {
          planner.beginSaying()
        } else if which == .lastTime {
          planner.useLastTimeSteps()
        } else {
          Task { await planner.suggest() }
        }
      }
    }
    .accessibilityElement(children: .contain)
    .accessibilityIdentifier("assignment-screen")
  }
}

/// One of the six kinds. Selected is shown with a thicker outline and a tick, not only colour.
struct KindChip: View {
  let label: String
  let selected: Bool
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack {
        if selected { Image(systemName: "checkmark") }
        Text(label)
      }
      .font(Theme.Typography.body)
      .foregroundStyle(Theme.Palette.ink)
      .frame(maxWidth: .infinity, minHeight: Theme.Space.touch)
      .background(
        selected ? Theme.Palette.card : Theme.Palette.sand,
        in: RoundedRectangle(cornerRadius: Theme.Space.corner)
      )
      .overlay(
        RoundedRectangle(cornerRadius: Theme.Space.corner)
          .stroke(
            selected ? Theme.Palette.moss : Theme.Palette.line,
            lineWidth: selected ? Theme.Space.tiny / 2 : Theme.Space.line)
      )
    }
    .accessibilityLabel(label)
    .accessibilityAddTraits(selected ? .isSelected : [])
    .accessibilityIdentifier("kind-\(label)")
  }
}
