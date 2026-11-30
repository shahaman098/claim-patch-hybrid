# Claim Patch Hybrid

Claim Patch keeps numbers in a Markdown report aligned with a CSV. **Claim Patch Hybrid** adds a Firebase AI Logic assistant with a device-only drafting mode and a hybrid mode that can use cloud Gemini.

Built for [#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/).

**Live demo:** https://claim-patch-hybrid-1130.web.app (desktop Chrome).

## How the AI is used

**AI-tag the whole report.** For every untagged number in the report:

1. The engine lists the calculations on the CSV that reproduce it.
2. Gemini reads the sentence and picks the one it means. It can also say the number is not from the data, such as a room number or a week.
3. The browser recalculates the pick.
4. Only verified matches can be inserted, and a person inserts each one.

On the sample, the result was the same on Gemini Nano (on device) and on Gemini in the cloud:

- It tagged the 4 data figures: 12, 75%, 94 and 5.75.
- It set aside all 4 numbers that are not from the data.

In **Device only** mode, the report never leaves the browser. A badge and the Firestore audit record show where each draft actually ran.

## Hybrid stack

- **Web (Chrome)** Firebase AI Logic with Gemini Nano and an explicit hybrid option
- **Firebase:** App Check, Anonymous Authentication, Firestore (audit log of hybrid runs)
- **Local:** original deterministic Claim Patch engine (check, discover, apply)

## Setup

```bash
npm ci
cp .env.example .env.local
# Fill Firebase web app keys and the App Check site key
npm run dev
```

Open http://127.0.0.1:5173 in desktop Chrome. The assistant starts in **Device only**. On a supported browser, select **Prepare on-device model**, wait for readiness and draft a tag from a sentence with one untagged number. Device-only mode declines the request if the browser's model is unavailable. Select **Hybrid with cloud fallback** to allow a Gemini cloud request. Hybrid prefers the device for short prompts and the cloud for longer prompts. The result shows the requested route and the SDK's inference source. The development server supports an optional App Check debug token. [Firebase inference modes](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)

The assistant's prompt holds the report sentence, the CSV column names and the candidate calculations the engine found (these can name category labels such as `group = A`). CSV rows stay in the browser. The app recalculates the proposed expression locally and shows when its value differs from the sentence. A matching value still needs review for meaning before the tag is inserted.

For a live audit, enable Anonymous Authentication in the Firebase project and apply [the included Firestore rules](firestore.rules). The app writes the requested route, actual inference source, prompt length and a server timestamp. Client reads, updates and deletes are denied.

## Tests

```bash
npm test
```

The integration test connects to fresh local Firebase Auth and Firestore emulators. It verifies audit records for the device-only and hybrid routes, rejects a cloud source for the device-only route, and checks invalid records and restricted operations. It needs Java 21 or newer and uses a demo project with synthetic values.

```bash
npx --yes firebase-tools@15.37.0 emulators:exec --project demo-claim-patch --only auth,firestore 'node scripts/verify-emulated-audit.mjs'
```

Run `node scripts/serve-sdk-fixture.mjs` and open `http://127.0.0.1:5188/?fixture=fallback&example=1` to see device-only refusal with the SDK's cloud-call counter at zero. Add `&policy=hybrid` for the explicit fallback case. Use `fixture=prepare` to test a simulated device-ready state. These inputs and model responses are synthetic.

## Licence

MIT (see LICENSE).
