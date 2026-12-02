# Claim Patch Hybrid

**Tagline**

Catch stale numbers in Markdown reports. Gemini suggests the calculation, your browser checks the CSV, and you approve the change.

**Platform**

Web (Chrome)

## Inspiration

A research assistant reruns an analysis and exports a fresh CSV. The report still quotes the old numbers. Finding them means checking each sentence against a spreadsheet and reconstructing the calculation behind it. The report may also contain results that are too early to share with a cloud service.

## What it does

Open a Markdown report and its CSV, then select **AI-tag the whole report**. The browser finds formulas that could explain each unlinked number. Gemini uses the surrounding sentence to choose a candidate or flag the number as unrelated. The browser reruns each proposed formula against the actual CSV. The author reviews its meaning and can insert a tag when the value matches. That tag stays with the Markdown, so the next CSV revision can be checked without asking the model again.

The bundled revision-study example starts with six tagged claims. Check identifies two stale values. Group C's mean score changes from **75.3 to 79.3** and its average revision time changes from **7.1 to 6.6** hours. Apply updates those two values. The app rechecks the report, finds **zero stale claims**, and exports the corrected Markdown and a change log.

## How we use Firebase

Device only is the default. In supported desktop Chrome, Firebase AI Logic runs Gemini Nano to draft tags from report sentences. If Nano is unavailable, the app asks the user to prepare it or select Hybrid with cloud fallback. With Hybrid selected, Gemini may receive the sentence, target number, column names, and candidate formulas, which can include category labels. The assistant shows the inference source. CSV rows stay in the browser, where calculations, review, and patching happen.

The cloud configuration uses Firebase App Check with reCAPTCHA Enterprise. Anonymous Firebase Auth and Firestore record routing metadata such as route, inference source, prompt length, and time. The audit excludes report sentences and CSV rows. Rules validate the record on creation and restrict client access.

## What we built during the hackathon

[Claim Patch](https://github.com/shahaman098/claim-patch) already had the local Markdown/CSV checker, manual discovery, patching and export. During BuildHybridAI we added the Firebase AI Logic assistant, device-only and opt-in hybrid routes, report-wide draft review, local verification of each model proposal, visible inference-source badges, and the Firebase App Check, Auth and Firestore integration.

## What we learned

On the bundled example, a run on each route produced four usable drafts, including a locally checked 75% pass rate. The room number and other incidental figures were skipped or rejected. Multiple formulas can still yield the same result. The highest score is 94 overall and also 94 within Group C. The author checks which calculation the sentence actually means before inserting its tag.

## Try it

The study sample opens automatically. Select **Check claims** to see the two stale values. In supported desktop Chrome, prepare Gemini Nano and select **AI-tag the whole report**. If Nano is unavailable, select **Run with cloud fallback** to opt into cloud inference. Review and insert a matching tag, then use **Check claims** and **Apply checked fixes** to export the updated report and change log.

- [Public demo video](https://youtu.be/QEiusOvs2lo)
- [Live demo](https://claim-patch-hybrid-1130.web.app/)
- [Public MIT source](https://github.com/shahaman098/claim-patch-hybrid)

**Built with**

Firebase AI Logic, Gemini Nano, Gemini, Firebase App Check, Firebase Authentication, Cloud Firestore, Firebase Hosting, JavaScript, Vite.
