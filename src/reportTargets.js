import { untaggedNumbers } from "./claimpatch.js";

// The sentence around a number, with claim markers and Markdown emphasis removed,
// so the model sees what a reader sees.
export function sentenceAround(report, start, end) {
  const lineStart = report.lastIndexOf("\n", start - 1) + 1;
  const lineEndAt = report.indexOf("\n", end);
  const lineEnd = lineEndAt === -1 ? report.length : lineEndAt;
  let from = lineStart, to = lineEnd;
  // Prose paragraphs can wrap across lines; list items and headings cannot.
  if (!/^\s*([-*]\s|#)/.test(report.slice(lineStart, lineEnd))) {
    const before = report.slice(0, start).search(/\n\s*\n(?![\s\S]*\n\s*\n)/);
    from = before === -1 ? 0 : before;
    const after = report.slice(end).search(/\n\s*\n/);
    to = after === -1 ? report.length : end + after;
  }
  const isBoundary = (i) => /[.!?]/.test(report[i]) && (i + 1 >= to || /\s/.test(report[i + 1]));
  let s = start - 1;
  while (s >= from && !isBoundary(s)) s--;
  let e = end;
  while (e < to && !isBoundary(e)) e++;
  return report.slice(s + 1, Math.min(e + 1, to))
    .replace(/<!--[\s\S]*?-->/g, "").replace(/\*\*|`/g, "").replace(/^\s*[-*]\s+/, "")
    .replace(/\s+/g, " ").trim();
}

// Untagged numbers worth asking about, each with its sentence.
export function draftTargets(report) {
  return untaggedNumbers(report)
    .filter((n) => !/^(19|20)\d\d$/.test(n.text))
    .filter((n) => !/^\s*#/.test(report.slice(report.lastIndexOf("\n", n.start - 1) + 1, n.start)))
    .map((n) => ({ ...n, line: report.slice(0, n.start).split("\n").length,
      sentence: sentenceAround(report, n.start, n.end) }));
}

// After inserting `length` characters at `at`, later targets move right.
export function shiftTargets(targets, at, length) {
  return targets.map((t) => (t.start >= at ? { ...t, start: t.start + length, end: t.end + length } : t));
}
