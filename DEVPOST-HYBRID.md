# Devpost submission: Claim Patch Hybrid (#BuildHybridAI 2026)

## Title

Claim Patch Hybrid

## Tagline

The model drafts and your data decides. Gemini Nano tags report numbers on your device, and the browser checks each one against the CSV.

## Platform

Web (Chrome)

## Inspiration

Reports, theses and project updates quote numbers from a dataset. When the data changes, some of those numbers go stale, and nobody knows which. Claim Patch already fixed that for numbers tagged with a calculation. But tagging an existing report by hand is slow, and the data is often unpublished. That makes it something you'd rather not paste into a cloud chatbot.

## What it does

- **Check and fix (existing engine).** Each tagged number carries its calculation, for example `mean(score) where group = C | round 1`. Check recalculates every claim from the CSV. Apply rewrites only the stale values and refuses if the report or the data changed since the preview.
- **AI-tag the whole report (new, the headline feature).** One click and Firebase AI Logic goes through every untagged number in the report. For each one, the Claim Patch engine first lists the calculations on the CSV that reproduce it. Gemini then reads the sentence and picks the one it means, or says the number is not from the data (a room number, a week, the study length). The browser recalculates every pick. Only verified matches get an Insert button, and a person inserts each one. On the sample report it tagged all 4 data figures (12, 75%, 94, 5.75) and set aside all 4 non-data numbers. That held both on Gemini Nano on the device and on Gemini in the cloud.
- **Single-sentence assistant (new).** Paste a sentence with an untagged number. Firebase AI Logic asks Gemini to propose the calculation that produced it, using only the sentence and the CSV column names.
  - **Device only** (default): runs on Gemini Nano in Chrome. If the on-device model is unavailable, it refuses and makes no cloud call.
  - **Hybrid with cloud fallback** (opt-in): prefers the device for short prompts and Gemini in the cloud for longer ones.
  - A badge shows where each draft actually ran ("Ran on this device (Gemini Nano)" or "Ran in the cloud (Gemini)"), using the SDK's reported inference source.
- **Verification loop.** The browser recomputes the proposed calculation on the local CSV and shows whether it reproduces the number in the sentence. Nothing is inserted until the user confirms. CSV rows never leave the browser.
- **Audit.** Each run writes the route, the actual inference source, the prompt length and a server timestamp to Firestore. Security rules allow only well-formed creates, reject a cloud source on the device-only route, and deny reads, updates and deletes from clients.

## How we built it

- `src/hybridAssistant.js`: `getAI`, `GoogleAIBackend` and `getGenerativeModel` with `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE` and `PREFER_IN_CLOUD`. Device-only checks Chrome's `LanguageModel` availability before creating or calling the model.
- `src/firebaseApp.js`: App Check with reCAPTCHA Enterprise, Anonymous Authentication, and the Firestore `hybridRuns` audit.
- `src/hybridDraft.js`: parses the model's proposal (or its "not from the data" answer) and recalculates it with the deterministic Claim Patch engine.
- `src/reportTargets.js`: finds each untagged number, extracts the sentence a reader sees, and keeps positions correct as tags are inserted.
- **Design choice: the engine narrows, the model chooses, the data decides.** Asking a small on-device model to write a calculation from scratch gave 1 usable answer out of 8 in our first live run. Giving it the engine's shortlist and asking it to pick the meaning gave 8 correct decisions out of 8 on Gemini Nano.
- `firestore.rules`: an audit log that only accepts creates.
- Tests: Node's test runner (15 tests). Firebase Auth and Firestore emulator tests for the audit rules. A browser SDK fixture with synthetic model responses proves device-only makes zero cloud calls when the model is missing.

## Built during the submission period

Claim Patch (the deterministic check, discover and apply engine) existed before the hackathon. During the submission period I added the Firebase AI Logic hybrid assistant, whole-report AI tagging with per-number verification, device-only and hybrid routing, the inference-source badge, the CSV verification of model drafts, App Check, Anonymous Auth, the Firestore audit and its security rules, the emulator verification and the SDK fixtures.

## Challenges

- Keeping device-only honest. Without an on-device model, the SDK could dispatch to its cloud transport. So the app checks availability itself, and a non-device source on that route is treated as an error.
- Model output is a proposal, not an answer. Every draft is recomputed against the data before a person sees an "insert" option.

## What's next

Explaining stale numbers in plain language on the device, a CLI that fails CI when a report goes stale, and Android using the same Firebase AI Logic hybrid API.

## Built with

firebase-ai-logic, gemini-nano, gemini, firebase-app-check, firebase-auth, cloud-firestore, firebase-hosting, javascript, vite

## Links

- Code: https://github.com/shahaman098/claim-patch-hybrid
- Live demo: https://claim-patch-hybrid-1130.web.app (desktop Chrome; Device only needs Chrome's built-in Gemini Nano, Hybrid works in any recent Chrome)
- Video: (YouTube URL)
