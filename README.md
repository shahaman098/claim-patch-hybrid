# Claim Patch Hybrid

Claim Patch keeps numbers in a Markdown report aligned with a CSV. **Claim Patch Hybrid** adds a Firebase AI Logic assistant that drafts claim tags using hybrid inference: Gemini Nano in Chrome when available, cloud Gemini when not.

Built for [#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/).

## Hybrid stack

- **Web (Chrome):** Firebase AI Logic with `InferenceMode` on-device preference for short prompts
- **Firebase:** App Check, Anonymous Authentication, Firestore (audit log of hybrid runs)
- **Local:** original deterministic Claim Patch engine (check, discover, apply)

## Setup

```bash
npm install
cp .env.example .env.local
# Fill Firebase web app keys + App Check site key + optional debug token
npm run dev
```

Open http://127.0.0.1:5173 in Chrome with on-device model support for full hybrid demo.

## Tests

```bash
npm test
```

## Licence

MIT (see LICENSE).