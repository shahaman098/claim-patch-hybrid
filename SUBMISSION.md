# BuildHybridAI 2026 submission notes

**Claim Patch Hybrid** helps research assistants reconcile a Markdown report with a revised CSV. The existing [Claim Patch](https://github.com/shahaman098/claim-patch) engine checks, links, patches, and exports claims locally. The hackathon work adds Firebase AI Logic, a whole-report review queue, Gemini Nano and cloud inference, local verification of proposed formulas, and the Firebase audit integration.

## Judge walkthrough

The [hosted app](https://claim-patch-hybrid-1130.web.app/) opens a study report and sample CSV. **Check claims** finds two stale values among six linked claims. Use **AI-tag the whole report** to draft calculations for numbers that still need links. Review and insert a tag, then check and apply the two fixes. Group C's mean moves from 75.3 to 79.3 and average revision time moves from 7.1 to 6.6 hours. The second check shows zero stale claims. Download the patched Markdown and the change log.

Choose **Device only** in supported desktop Chrome for Gemini Nano, or opt into **Hybrid with cloud fallback**. On both routes the browser recomputes each candidate on the CSV. Cloud inference can receive the selected sentence, target number, column names, and candidate formulas with category labels. The CSV rows stay in the browser.

## Verification

- The live Nano batch produced four verified formulas with eight device inferences and zero cloud inferences. One invalid duration proposal was rejected locally. The hosted cloud run also produced four verified formulas, with all eight drafts reported in the cloud.
- The live report was checked, amended and checked again. The patched Markdown was downloadable. Both inference sources were observed on the hosted app.
- `npm test` passes 16 tests. The production build succeeds. Browser regression checks using synthetic model responses cover insertion during batch drafting, explicit skip results, and mismatched drafts withholding their tag.
- The controlled Firebase SDK fixture checks device-only refusal when Nano is absent. Auth and Firestore emulator checks cover audit metadata validation and access rules. Live Gemini use is demonstrated separately.

## Submission

Use [the Devpost copy](DEVPOST-HYBRID.md), the [public MIT source](https://github.com/shahaman098/claim-patch-hybrid), and the hosted URL. The 97-second demo was captured from the hosted app and has English narration and captions. Devpost requires its YouTube URL to be public. Verify public source parity and the final submission receipt before the 30 November deadline at **22:00 GMT**. [Rules](https://firebasehybridaihackathon.devpost.com/rules) · [Official schedule](https://firebasehybridaihackathon.devpost.com/details/dates)
