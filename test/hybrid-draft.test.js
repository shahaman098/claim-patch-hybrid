import assert from "node:assert/strict";
import test from "node:test";
import { parseCSV, untaggedNumbers } from "../src/claimpatch.js";
import { checkHybridDraft } from "../src/hybridDraft.js";

const table = parseCSV("group,score\nA,72\nA,76\nB,85\n");

function draft(document, sentence, ids = []) {
  return checkHybridDraft(JSON.stringify(document), untaggedNumbers(sentence)[0], table, new Set(ids));
}

test("generates the local marker and recalculates the stated number", () => {
  assert.deepEqual(draft({ id: "group_a", expression: "mean(score) where group = A", suggestion: "ignored" },
    "Group A averaged 74.0 points."), {
    id: "group_a", expression: "mean(score) where group = A",
    marker: "<!-- claim group_a: mean(score) where group = A -->",
    computed: "74.0", reported: "74.0", matches: true,
  });
});

test("reveals a numeric mismatch and generates a new id when the draft collides", () => {
  const result = draft({ id: "group_a", expression: "mean(score) where score < 85" },
    "The reported average is 71.0 points.", ["group_a"]);
  assert.equal(result.computed, "74.0");
  assert.equal(result.matches, false);
  assert.equal(result.marker, "<!-- claim mean_score_score_85: mean(score) where score < 85 -->");
});

test("rejects unknown columns, percent mismatches and a broken marker", () => {
  assert.throws(() => draft({ expression: "mean(age)" }, "The average is 74."), /not in the CSV/);
  assert.throws(() => draft({ expression: "mean(score)" }, "The share is 74%."), /wrong unit/);
  assert.throws(() => draft({ expression: "mean(score) --> anything" }, "The average is 74."), /usable claim/);
});

test("accepts a single JSON fence and suggests an id when the model omits it", () => {
  const response = '```json\n{"expression": "count()"}\n```';
  const result = checkHybridDraft(response, untaggedNumbers("There were 3 rows.")[0], table, new Set());
  assert.equal(result.marker, "<!-- claim count: count() -->");
  assert.equal(result.matches, true);
});
