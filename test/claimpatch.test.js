import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apply, candidateExpressions, check, discover, evaluate, findClaims, formatLike, parseCSV, parseExpr, tag } from "../src/claimpatch.js";

const csv = readFileSync(new URL("../sample/results.csv", import.meta.url), "utf8");
const report = readFileSync(new URL("../sample/report.md", import.meta.url), "utf8");
const table = parseCSV(csv);

test("aggregates match an independent calculation", () => {
  assert.equal(evaluate(parseExpr("mean(score)"), table), 73);
  assert.equal(evaluate(parseExpr("median(score)"), table), 74.5);
  assert.equal(evaluate(parseExpr("mean(score) where group = B"), table), 67.75);
  assert.equal(evaluate(parseExpr("share() where passed = yes"), table), 75);
  assert.equal(evaluate(parseExpr("count() where score >= 80"), table), 4);
  assert.equal(evaluate(parseExpr("max(score) where group = C and hours > 6"), table), 94);
});

test("formatting follows the report's precision and separators", () => {
  assert.equal(formatLike("72.0", 72), "72.0");
  assert.equal(formatLike("1,204", 1203.6), "1,204");
  assert.equal(formatLike("6.6", 6.625, 1), "6.6");
});

test("check finds each claim and flags only the stale ones", async () => {
  const r = await check(report, csv);
  assert.equal(r.summary.total, 6);
  const byId = Object.fromEntries(r.claims.map((c) => [c.id, c]));
  assert.equal(byId.mean_c.status, "stale");
  assert.equal(byId.mean_c.computed, "79.3");
  assert.equal(byId.hours_c.status, "stale");
  assert.equal(byId.hours_c.computed, "6.6");
  assert.equal(byId.mean_b.status, "ok");
  assert.equal(r.summary.error, 0);
});

test("apply writes only the stale values and a rerun proposes nothing", async () => {
  const preview = await check(report, csv);
  const res = await apply(preview, report, csv, { now: new Date("2026-11-22T00:00:00Z") });
  assert.equal(res.applied, true);
  assert.deepEqual(res.log.edits.map((e) => e.id).sort(), ["hours_c", "mean_c"]);
  assert.match(res.report, /Group C mean: \*\*79\.3\*\*<!-- claim mean_c/);
  const again = await check(res.report, csv);
  assert.equal(again.summary.stale, 0);
  const noop = await apply(again, res.report, csv);
  assert.equal(noop.applied, false);
  assert.equal(noop.report, res.report);
});

test("apply refuses if the report or the data changed after the preview", async () => {
  const preview = await check(report, csv);
  const editedReport = report.replace("Week 6", "Week 7");
  const r1 = await apply(preview, editedReport, csv);
  assert.equal(r1.applied, false);
  assert.match(r1.refused, /report changed/);
  const editedData = csv.replace("s12,C,94", "s12,C,40");
  const r2 = await apply(preview, report, editedData);
  assert.equal(r2.applied, false);
  assert.match(r2.refused, /data changed/);
  assert.equal(r2.report, report);
});

test("bad claims are reported, not guessed", async () => {
  const bad = "Total: 5<!-- claim t: sum(missing) -->\nOops <!-- claim u: mean(score) -->\nX 3<!-- claim t: count() -->";
  const r = await check(bad, csv);
  assert.deepEqual(r.claims.map((c) => c.status), ["error", "error", "error"]);
  assert.match(r.claims[0].error, /not in the CSV/);
  assert.match(r.claims[1].error, /no number directly before/);
  assert.match(r.claims[2].error, /duplicate/);
});

test("discover links untagged numbers to calculations and skips the rest", () => {
  const found = discover(report, csv);
  const byText = Object.fromEntries(found.map((f) => [f.text, f]));
  assert.ok(byText["12"].matches.includes("count()"));
  assert.ok(byText["75"].matches.includes("share() where passed = yes"));
  assert.ok(byText["94"].matches.includes("max(score)"));
  assert.ok(byText["5.75"].matches.includes("mean(hours)"));
  assert.equal(byText["214"], undefined);
  assert.equal(byText["6"], undefined, "6 weeks is not a rounded mean");
  const one = candidateExpressions(parseCSV("name,team,x\na,red,1\nb,red,2\nc,blue,3\n"));
  assert.ok(!one.some((e) => e.filters.some((f) => f.value === "blue")), "single-row filter skipped");
  assert.ok(one.some((e) => e.filters.some((f) => f.value === "red")));
  assert.ok(!found.some((f) => f.matches.some((m) => m.includes("student ="))), "id column is not a group");
  assert.ok(!found.some((f) => f.text === "73.0"), "tagged claims are not rediscovered");
});

test("tag turns a discovered number into a checked claim", async () => {
  const found = discover(report, csv).find((f) => f.text === "94");
  const tagged = tag(report, found, "max(score)");
  const claims = findClaims(tagged);
  assert.ok(claims.some((c) => c.id === "max_score" && c.valueText === "94"));
  const r = await check(tagged, csv);
  assert.equal(r.claims.find((c) => c.id === "max_score").status, "ok");
});
