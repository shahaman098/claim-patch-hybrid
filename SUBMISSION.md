# BuildHybridAI 2026 submission notes

## Project

**Claim Patch Hybrid** extends [Claim Patch](https://github.com/shahaman098/claim-patch) (HackForge-ranked idea, shipped Nov 2026) with Firebase AI Logic hybrid inference for the #BuildHybridAI hackathon.

## Existing vs new (rules: significant update after 9 Nov 2026)

| Layer | Before (claim-patch) | Added during submission period |
| --- | --- | --- |
| Claim math | Deterministic local engine | unchanged |
| Data privacy | CSV/report stay in browser | unchanged for check/apply |
| AI | none at runtime | Firebase AI Logic hybrid assistant |
| Firebase | none | App Check, Anonymous Auth, Firestore audit log |
| Routing | n/a | Short prompts prefer on-device Gemini Nano; long prompts prefer cloud |

## Firebase AI Logic

- `src/hybridAssistant.js`: `getAI`, `GoogleAIBackend`, `getGenerativeModel` with `InferenceMode.PREFER_ON_DEVICE` / `PREFER_IN_CLOUD`
- `src/firebaseApp.js`: `initializeAppCheck`, anonymous auth, Firestore `hybridRuns` collection

## Still required before Devpost submit

1. Create Firebase project; enable AI Logic, App Check (reCAPTCHA Enterprise), Auth, Firestore
2. Copy `.env.example` to `.env.local` (gitignored)
3. `npm run build` and deploy `dist/` (Firebase Hosting or GitHub Pages)
4. Record ≤3 min YouTube demo showing hybrid route + claim check flow
5. Complete Devpost submission (platform: Web/Chrome)

## Sprint 3 quota

Final Google Account Quota request window: Wed 25 Nov 2026 10:00 AM PT (form on Devpost rules page).