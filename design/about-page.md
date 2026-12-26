# The page about the app (`about/`)

Status: built and tested 2026-12-25. The parent asked for it, to link from the cih.com home page. Ben has not seen it: the words and look are his to change.

- **Where:** `about/index.html` and `about/about.css`, copied to the server with the app by `npm run build:site`. Its address is the app's address plus `about/`. Plain HTML, no script, nothing stored or sent.
- **What it says:** what the app does with one real example, what it won't do, what can leave the device, how to put it on a home screen, and why it is made this way.
- **Rules:** the research wording is the supported sentence in `00-knowledge-summary.md` section 6, with its limits (rule 8). No full name, school, contact address or TestFlight link.
- **Keep it true:** when what leaves the device changes (T8), change "Your data" here too. A logic test fails if the example no longer matches what the step maker gives.
- **Parity:** a web page about both apps, not a feature, so there is no iPhone version.
