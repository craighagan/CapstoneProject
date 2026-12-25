# TestFlight from GitHub: setup and use

Written 2026-12-17 at the parent's request. The workflow is `.github/workflows/testflight.yml` (repository root, because GitHub only reads workflows there). The parent authorised that one file outside `ios/`. Nothing in the app changed.

**Not yet run.** It was written on Linux and cannot be run there. The first real run happens on a GitHub macOS runner. Expect to fix one or two things; the logs are kept as a download when a run fails.

## How it works

**The release branch is `testflight` (2026-12-25, the parent asked for one).** `main` is where work lands; `testflight` holds only what testers get. The workflow refuses to build anything that is not on it, and runs the logic tests first.

To release:

1. Check `main` on a real phone (`checks/device-checks.md`).
2. Merge `main` into `testflight` with a pull request on GitHub (base `testflight`, compare `main`), so there is a record of what went out.
3. Actions, TestFlight, Run workflow, and pick the branch `testflight`. (Or push a tag that starts with `tf-` from that branch.)

A fix for testers goes to `main` first, then the same way. Never commit straight to `testflight`.

Pressing Run workflow, or pushing a tag that starts with `tf-`, makes a macOS runner archive `ios/App/FocusApp.xcodeproj` (scheme `FocusApp`, Release) and upload it to App Store Connect. It signs with an App Store Connect API key and automatic signing (team `ANA76MNRSN`), so no certificate or profile files are stored anywhere. The build number is `100 + the run number`, always above the local builds (last local build was 29). Version stays `0.1` from the project file.

Ordinary pushes do nothing. macOS minutes cost money (private repos: 10 times the Linux rate).

## One-time steps for the parent

Agents never handle these values (`AGENTS.md` section 9, rule 9).

1. **App Store Connect key.** App Store Connect, Users and Access, Integrations, App Store Connect API, Team Keys, add a key. Role **Admin** is the safe choice for cloud signing (check: App Manager may be enough). Download the `.p8` file once; Apple will not show it again. Note the Key ID and the Issuer ID.
2. **GitHub secrets.** Repository, Settings, Secrets and variables, Actions, New repository secret:
   - `ASC_KEY_ID`: the Key ID
   - `ASC_ISSUER_ID`: the Issuer ID
   - `ASC_KEY_P8`: the whole contents of the `.p8` file, including the BEGIN and END lines
3. **Merge to the default branch.** A workflow can only be run by hand from the Actions tab once it is on `main`. Tag pushes use the workflow in the tagged commit.
4. **Check the app record.** Bundle ID must be `com.craighagan.benssteps`. The record's version page says 1.0 and the project says 0.1. TestFlight is fine with 0.1. Before App Store submission, set `MARKETING_VERSION` to 1.0 in all four places.
5. **Run it.** Actions, TestFlight, Run workflow, with the branch `testflight` picked. Watch the run. After upload, Apple processes the build for roughly 5 to 30 minutes (check) before it shows under TestFlight.

## In App Store Connect, after the first build appears

- **Export compliance:** already answered in the app (`ITSAppUsesNonExemptEncryption = NO`), so Apple should not ask.
- **Internal testing (no Apple review):** TestFlight, Internal Testing, add a group, add testers. They must already be users in Users and Access. Ben is 18 and can be one.
- **External testing (Beta App Review on the first build):** do not start until `PROGRESS.md` says the T14 answer-giving checks are cleared, D8 is confirmed, and parents and teacher have agreed (`PARENT-STEPS.md` section E). External groups need the Test Information below.

### Test Information (draft; Ben and the parent approve the words)

- **Beta app description:** Ben's Steps helps students break schoolwork into small steps and do one at a time. This is a test version. It is a study tool, not medical advice.
- **What to test:** Paste an assignment, make steps, edit one, press Start, use the five buttons, try Talk and Look it up. Tell us anything confusing, and anything that sounded like a finished answer.
- **Feedback email, contact name, phone:** the parent's. Not Ben's.
- **Privacy policy URL, marketing URL:** the hosted pages (see below).
- **Sign-in:** none required.

## Public pages (privacy, support, marketing)

Files are in `release/pages/`: `index.html`, `support.html`, `privacy.html`, `style.css`. They hold the words from `PRIVACY-POLICY-DRAFT.md` and `SUBMISSION-TEXT-DRAFT.md`. Four placeholders must be filled before publishing: `{{PUBLISHER}}`, `{{CONTACT_EMAIL}}`, `{{UPDATED}}`, `{{MIN_AGE}}`. Fill them with `sed` and confirm `grep -r '{{' release/pages` prints nothing.

**Where to host.** GitHub Pages on a free account needs a public repository, and this repository holds Ben's research, family planning notes and the web app. Do not make it public. Recommended: a new public repository containing only the contents of `release/pages/`, with Pages set to deploy from `main`, folder `/`. The page address will be `https://<user>.github.io/<repo>/privacy.html`. A custom domain is optional.

Read the privacy page as the publisher before it goes live. It is not legal advice, and the audience includes minors.

## What is unverified

- Whether `xcodebuild -exportArchive` with `destination upload` and an API key works on the runner with this project. An earlier note in `PROGRESS.md` says uploading from the command line failed, but that was on the parent's Mac without a key. If it fails again, the fallback is to export an `.ipa` and upload it with `xcrun altool --upload-app` and the same key.
- Whether the API key role needs to be Admin.
- That the project builds on GitHub's `xcode-27` runner (changed from `macos-26` on 2026-12-25: the app names iOS 27 types, which need Xcode 27). The log prints the Xcode and SDK versions at the start.
- Whether signing works on a second run. Each run is a fresh Mac, and others report that the certificate left by the first run blocks the next one until it is revoked. Not handled yet.
- Processing time and Beta App Review time.
- The archive has not been built on the runner; the project's build and test checks were not run by this change.
