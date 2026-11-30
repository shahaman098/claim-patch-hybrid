import assert from "node:assert/strict";
import test from "node:test";
import { parseCSV, tag, untaggedNumbers } from "../src/claimpatch.js";
import { checkHybridDraft } from "../src/hybridDraft.js";
import { draftTargets, shiftTargets } from "../src/reportTargets.js";
import { SAMPLE_CSV, SAMPLE_REPORT } from "../sample/samples.js";

test("lists untagged numbers with the sentence a reader sees, skipping headings", () => {
  const targets = draftTargets(SAMPLE_REPORT);
  assert.deepEqual(targets.map((t) => t.text + (t.isPct ? "%" : "")), ["12", "6", "75%", "94", "5.75", "214", "1", "6"]);
  const t94 = targets.find((t) => t.text === "94");
  assert.equal(t94.sentence, "75% of students passed, and the highest score was 94.");
  assert.equal(targets.find((t) => t.text === "5.75").sentence, "Students revised for 5.75 hours a week on average.");
});

test("verifies a targeted draft and keeps offsets valid after inserting earlier tags", () => {
  const table = parseCSV(SAMPLE_CSV);
  let report = SAMPLE_REPORT;
  let targets = draftTargets(report);
  const ids = new Set();
  for (const [text, expression] of [["75", "share() where passed = yes"], ["94", "max(score)"], ["5.75", "mean(hours)"]]) {
    const i = targets.findIndex((t) => t.text === text);
    const draft = checkHybridDraft(JSON.stringify({ expression }), targets[i], table, ids);
    assert.equal(draft.matches, true, text);
    const before = report;
    report = tag(report, targets[i], draft.expression, draft.id);
    ids.add(draft.id);
    targets = shiftTargets(targets, targets[i].end, report.length - before.length);
  }
  assert.match(report, /94<!-- claim max_score: max\(score\) -->/);
  assert.match(report, /5\.75<!-- claim mean_hours: mean\(hours\) -->/);
  assert.equal(untaggedNumbers(report).length, draftTargets(SAMPLE_REPORT).length + 1 - 3);
});

test("a null expression means the number is not from the data", () => {
  const table = parseCSV(SAMPLE_CSV);
  const room = draftTargets(SAMPLE_REPORT).find((t) => t.text === "214");
  assert.deepEqual(checkHybridDraft('{"expression": null}', room, table, new Set()), { skip: true, reported: "214" });
});

test("recovers only an exact engine candidate from a malformed pick", () => {
  const table = parseCSV(SAMPLE_CSV);
  const t94 = draftTargets(SAMPLE_REPORT).find((t) => t.text === "94");
  const shortlist = ["max(score)", "max(score) where group = C"];
  const draft = checkHybridDraft('{"expression":"option max(score)"}', t94, table, new Set(), shortlist);
  assert.equal(draft.expression, "max(score)");
  assert.equal(draft.matches, true);
  assert.throws(() => checkHybridDraft('{"expression":"option max(hours)"}', t94, table, new Set(), shortlist));
  assert.throws(() => checkHybridDraft('{"expression":"option max(score)"}', t94, table, new Set()));
  const filtered = ["max(score)", "max(score) where passed = yes"];
  assert.equal(checkHybridDraft('{"expression":"max(score where passed = yes)"}', t94, table, new Set(), filtered).expression,
    "max(score) where passed = yes");
  assert.throws(() => checkHybridDraft('{"expression":"max(hours where passed = yes)"}', t94, table, new Set(), filtered));
});
