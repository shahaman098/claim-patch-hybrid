# BuildHybridAI 2026: Command Centre

Last verified: 30 Nov 2026, 15:40 UTC. Sources were the Devpost overview, rules and updates pages, read through a signed-in browser.

## A. Executive brief

- **Event.** #BuildHybridAI 2026, run by Google (Firebase) and managed by Devpost. 6,487 participants. $30,000 in cash prizes.
- **Our entry.** Claim Patch Hybrid, for the Web (Chrome) platform. It adds a Firebase AI Logic hybrid assistant to the existing Claim Patch engine.
- **Position.** The code is built, tested (12/12) and public on GitHub under the MIT licence. The blind review in HackForge scored it 6.5/10.
- **Live.** Firebase project `claim-patch-hybrid-1130` is live at https://claim-patch-hybrid-1130.web.app, with AI Logic (Gemini Developer API), App Check, Anonymous Auth, Firestore audit and rules.
- **Strategy for the next six hours.** No new ideation. The organiser's guidance for the final day is "Don't plan to build on deadline day." Every remaining hour goes to the live setup, the video and the submit.

## B. Timeline (UK time is GMT in November)

| Event | Official time | UK time |
|---|---|---|
| Submission deadline | 30 Nov 2026, 2:00 PM PT | **30 Nov, 22:00** |
| Judging | 10 Dec, 9:00 AM PT to 16 Dec, 2:00 PM PT | 10 Dec 17:00 to 16 Dec 22:00 |
| Quota sprint 3 (final) | Request by 25 Nov, 10:00 AM PT | Closed |

The organiser's update says: "A started draft isn't submitted. Hit Submit now, then keep editing until the deadline." **Submit early, then keep editing.**

## C. Compliance matrix

| # | Requirement (official wording, abridged) | Applies | Status | Evidence / owner |
|---|---|---|---|---|
| 1 | Over the age of majority; not in an excluded country | Yes | NOT YET VERIFIED | Owner confirms |
| 2 | Gen AI app using Firebase AI Logic, with Firebase products such as App Check, Firestore and Auth | Yes | CONFIRMED in code | `src/hybridAssistant.js`, `src/firebaseApp.js` |
| 3 | Web (Chrome): Gemini Nano via Firebase AI Logic | Yes | CONFIRMED live 30 Nov, device and cloud routes | Hosted app, Firestore audit |
| 4 | "Firebase AI Logic requires App Check; debug tokens are accepted in submissions" | Yes | CONFIRMED live | reCAPTCHA Enterprise App Check registered; AI Logic enforces it; live cloud call succeeded |
| 5 | Existing app: "provide a summary of what you built during the submission period" | Yes | CONFIRMED (copy ready) | `DEVPOST-HYBRID.md`, "Built during the submission period" |
| 6 | Description covering how Firebase AI Logic is used, features, and value proposition | Yes | CONFIRMED (copy ready) | `DEVPOST-HYBRID.md` |
| 7 | Public GitHub or GitLab repo with Firebase AI Logic "imported and actually called" | Yes | CONFIRMED | github.com/shahaman098/claim-patch-hybrid (public) |
| 8 | Open source licence "detectable and visible at the top of the repository page" | Yes | CONFIRMED | GitHub detects MIT |
| 9 | Public YouTube video, 3 minutes or less, in English, showing the app working on its platform | Yes | NOT DONE | Owner records. Script in section M |
| 10 | Select at least one platform | Yes | NOT DONE | Choose Web (Chrome) on the form |
| 11 | Must "function as depicted in the video" | Yes | NOT YET VERIFIED | Record only real runs |
| 12 | Hosted URL for testing (strongly encouraged) | Optional | CONFIRMED | https://claim-patch-hybrid-1130.web.app |
| 13 | Available free of charge; English materials | Yes | CONFIRMED | |
| 14 | Devpost submission form complete and submitted | Yes | BLOCKED | reCAPTCHA and final submit belong to the owner |

## D. Tracks and prizes

| Prize | Cash | Our eligibility |
|---|---|---|
| Grand Prize | $10,000 plus interview and blog post | Eligible. Multi-platform apps get "strong consideration", and we are single-platform, which is a known handicap |
| 1st Runner Up | $7,000 plus interview and blog post | Eligible |
| 2nd Runner Up | $4,000 | Eligible |
| Best Web / Android / iOS app | $3,000 each | **Best Web (Chrome)** is our realistic target |

Adding Android or iOS today is explicitly out of scope. It would risk the only platform we have.

## E. Channels

| Platform | Channel | Status |
|---|---|---|
| Devpost | Updates, Discussions, FAQs on firebasehybridaihackathon.devpost.com | Updates read 30 Nov |
| Discord | #BuildHybridAI on the Devpost Discord, #hackathon-help | Not joined. Low value on deadline day |
| Luma | Build Session, 12 Nov (a recording exists) | Not watched |

Monitoring is **not active**. Before submitting, check the Updates page once by hand for a deadline change.

## K. Strategy and differentiation

- **Pitch.** "The model drafts and your CSV decides." Claim Patch uses the on-device model only to propose a tag linking a sentence's number to a calculation. The browser then recomputes that calculation on the real data, and a person approves it. Unpublished data never leaves the device in device-only mode.
- **Why hybrid matters here.** Researchers' unpublished data is the privacy case. Device-only is the default, and the cloud is opt-in and visibly labelled.
- **What judges will remember.** A green "Ran on this device (Gemini Nano)" badge. Then a switch to hybrid shows an amber "Ran in the cloud (Gemini)" badge for a long prompt. Then the CSV recalculation catches the model's number when it is wrong.

## L. Red-team scorecard (official criteria, equal weight, 1 to 5)

| Criterion | Now | Main weakness | Fix |
|---|---|---|---|
| Technological Implementation | 3 | Live hybrid run not yet shown. Audit and App Check not live | Live Firebase setup, then show both routes for real in the video |
| Design | 3 | The AI panel is one section inside the original tool | Visible device/cloud badge (done 30 Nov). Open the video on the AI moment |
| Potential Impact | 3.5 | The audience (students writing data reports) has to be made concrete | Open on a real stale-number scenario |
| Quality of the Idea | 3 | Tag drafting could look like a small use of the model | Pitch the trust loop: the model proposes, deterministic code verifies |

HackForge blind review (Codex): 6.5/10 overall. The file is `idea-forge/runs/buildhybridai-2026/2026-11-30-review/review-codex.json`.

Likely judge questions:
- *What did you build in the period?* The hybrid assistant, App Check, Anonymous Auth, the Firestore audit and its rules, and the source-verification UI. The engine existed before.
- *Is the integration meaningful?* The model's output never enters the report unless the browser's own calculation reproduces the number.
- *What if the device model is missing?* Device-only refuses and makes zero cloud calls (fixture-tested). Hybrid falls back and labels the result "cloud".

## M. Demo script (under 3 minutes, desktop Chrome, live project)

Before recording, open the live site in your own Chrome, select Device only, press Prepare on-device model and wait for "Gemini Nano is ready". Then reload so the sample is fresh.

1. **0:00 Problem.** "This report was written before the data changed. Which numbers are wrong, and which numbers are even from the data?" Press **1. Check claims**: 2 of 6 are stale.
2. **0:20 Headline.** With Device only selected, press **✦ AI-tag the whole report**. The 8 rows fill in, each with a green **on device** chip. Read out what actually appears, because Nano can vary a little between runs. In our live runs it verified 12 as count(), 75% as the pass rate, 94 as max(score) and 5.75 as mean(hours), and set aside room 214 and the week numbers: "Gemini Nano decided that without the report leaving this laptop."
3. **0:55 Trust loop.** "The engine lists the calculations that reproduce each number. Gemini picks what the sentence means. Then the browser recalculates it. Nothing goes in unless the data agrees, and a person inserts it." Press **Insert tag** on each verified row. Check now shows 10 claims.
4. **1:25 Hybrid.** Switch to **Hybrid with cloud fallback**. Paste this exact sentence into the single-sentence box (it is long enough that the cloud is preferred; verified live at 18:15 UTC) and press Draft:
   > Across all twelve students in the revision study, including the ones who took part in the extra evening sessions that the department ran in the second half of term and who also handed in every weekly practice paper on time, the single highest score that anyone achieved on the final assessment was 94 marks out of a possible hundred.

   The amber **"Ran in the cloud (Gemini)"** badge appears, with the route and source line.
5. **1:50 Fix.** Press **3. Apply checked fixes**. Only the 2 stale values change. Download the audit log.
6. **2:10 Firebase.** Firebase console: Firestore `hybridRuns` shows both routes with the source. Mention that App Check is enforced on AI Logic.
7. **2:35 Close.** "Private by default, cloud only when you choose, and every number checked against your data."

## O. Immediate priorities (in order)

1. **Owner:** add Firebase to `claim-patch-hybrid-1130` while signed in as sahkris0844. Two-step verification is required.
2. **Claude:** register the web app and write `.env.local`. Turn on Anonymous Auth, Firestore and its rules, a reCAPTCHA Enterprise key and App Check. Build and deploy to Hosting. Verify the live app.
3. **Owner:** pass the Devpost reCAPTCHA, paste `DEVPOST-HYBRID.md` and **submit early**.
4. **Owner:** record the video in desktop Chrome using the script in section M. Publish it as public on YouTube and add the link to the submission.
5. **Owner:** check the Updates page once, and confirm the submission shows as submitted before 22:00 UK.

## Change log

- 30 Nov 15:40 UTC: Created. Added the device/cloud badge and a label for an inferred inference source. Ran the HackForge review.
- 30 Nov 15:52 UTC: Firebase added (via amanshah0842, Editor). Web app, AI Logic, App Check (reCAPTCHA Enterprise), Anonymous Auth, Firestore (eur3) and rules set up. Hosting deployed. Live hybrid draft ran in the cloud, App Check passed, and the Firestore audit record was confirmed (route prefer_on_device, source in_cloud). Fixed a stale badge after a policy switch.
- 30 Nov 16:48 UTC: The device route was verified live on the hosted app in Chrome 158 after the Gemini Nano download (about 3 minutes). The badge read "Ran on this device (Gemini Nano)", the route was only_on_device and the SDK reported on_device. "Calculation matches 72.0" appeared and the audit saved. Firestore holds both route records.
- 30 Nov 18:20 UTC: Added "AI-tag the whole report". The engine shortlists the calculations that reproduce each number, the model picks the meaning or says the number isn't from the data, the browser verifies, and a person inserts. Verified live: Gemini Nano 8 of 8 correct (4 tagged, 4 set aside); cloud 8 of 8; device-only with no model stops with zero cloud calls. Fixed the footer source link, the page title and the package licence (MIT). Tests 15/15.
- 30 Nov 18:16 UTC: Hybrid privacy text now says what is actually sent (sentences, column names, candidate calculations with category labels; never rows). Live check on a machine with Nano: device only gave "Ran on this device", Calculation matches 94; Hybrid with the long sentence gave route prefer_in_cloud, "Ran in the cloud (Gemini)", matches 94. Both audits saved.
