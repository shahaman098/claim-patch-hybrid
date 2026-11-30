# BuildHybridAI 2026 submission notes

## Project

**Claim Patch Hybrid** extends [Claim Patch](https://github.com/shahaman098/claim-patch) (HackForge-ranked idea, shipped Nov 2026) with Firebase AI Logic hybrid inference for the #BuildHybridAI hackathon.

## Existing work and additions during the submission period

| Layer | Before (claim-patch) | Added during submission period |
| --- | --- | --- |
| Claim math | Deterministic local engine | unchanged |
| Data privacy | CSV/report stay in browser | unchanged for check/apply |
| AI | none at runtime | Firebase AI Logic hybrid assistant |
| Firebase | none | App Check, Anonymous Auth, Firestore audit log |
| Routing | n/a | Device-only default. The hybrid option prefers Gemini Nano for short prompts and cloud Gemini for longer prompts. |

## Firebase AI Logic

- `src/hybridAssistant.js` uses `getAI`, `GoogleAIBackend` and `getGenerativeModel` with `ONLY_ON_DEVICE`, `PREFER_ON_DEVICE` and `PREFER_IN_CLOUD`. Device-only checks Chrome's model availability before creating or calling the SDK model.
- `src/firebaseApp.js`: `initializeAppCheck`, anonymous auth, Firestore `hybridRuns` collection
- `src/hybridDraft.js`: checks the returned expression and recalculates it from the local CSV before displaying the proposed tag
- `firestore.rules`: the audit accepts authenticated creates with route, inference source, prompt length and server time. Clients cannot read or alter those records.

## Local testing evidence

The browser exercised the Firebase AI Logic Web SDK using controlled model responses. Device-only produced zero cloud inference calls when the browser model was absent, unavailable or removed during the readiness check. Explicit hybrid fallback succeeded. The Firebase Auth and Firestore emulators accepted the device-only and hybrid audit records and rejected invalid combinations. The stored records contained exactly the four audit fields. The final video needs results from the configured Gemini Nano and cloud models.

## Still required before Devpost submit

1. Create Firebase project; enable AI Logic, App Check (reCAPTCHA Enterprise), Auth, Firestore
2. Copy `.env.example` to `.env.local` (gitignored)
3. Run `npm run build`. Include the public source URL and reproducible testing instructions. A public hosted build is encouraged by the rules.
4. Record a public YouTube demo of at most three minutes showing both hybrid routes and the claim check.
5. Complete the Devpost submission for Web (Chrome).

## Sprint 3 quota

The official timeline closes submissions on 30 November at 14:00 PST (22:00 GMT). The optional last quota-request window closed on 25 November at 10:00 PST. [Official timeline](https://firebasehybridaihackathon.devpost.com/details/dates) · [Rules](https://firebasehybridaihackathon.devpost.com/rules)
