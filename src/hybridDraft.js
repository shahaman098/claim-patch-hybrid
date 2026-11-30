import { evaluate, formatExpr, formatLike, parseExpr, suggestId } from "./claimpatch.js";

export function checkHybridDraft(text, number, table, existingIds, candidates = []) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);
  let draft;
  try {
    draft = JSON.parse(fenced ? fenced[1] : trimmed);
  } catch {
    throw new Error("The model did not return a readable claim draft.");
  }
  if (draft && typeof draft === "object" && draft.expression === null) {
    return { skip: true, reported: number.text + (number.isPct ? "%" : "") };
  }
  if (typeof draft?.expression !== "string" || /<!--|-->|[\r\n]/.test(draft.expression)) {
    throw new Error("The model did not return a usable claim calculation.");
  }
  let expression;
  try {
    expression = parseExpr(draft.expression);
    evaluate(expression, table); // an unknown column only surfaces here
  } catch (error) {
    // A small model sometimes wraps the right shortlist entry in extra syntax.
    // Recover only an exact engine candidate it quoted; anything else stays rejected.
    // Also accept a misplaced bracket or spacing: the pick must equal one candidate once both are ignored.
    const loose = (e) => e.replace(/[\s()]/g, "").toLowerCase();
    const quoted = candidates.filter((c) => draft.expression.includes(c)).sort((a, b) => b.length - a.length)[0]
      ?? candidates.find((c) => loose(c) === loose(draft.expression));
    if (!quoted) throw error;
    expression = parseExpr(quoted);
  }
  if (number.isPct !== (expression.fn === "share")) {
    throw new Error("The draft uses the wrong unit for the number in the sentence.");
  }
  const value = evaluate(expression, table);
  if (!Number.isFinite(value)) throw new Error("The draft calculation did not return a finite value.");
  const computed = formatLike(number.text, value, expression.round);
  const canonical = formatExpr(expression);
  const id = typeof draft.id === "string" && /^[a-z][a-z0-9_]{0,39}$/.test(draft.id) && !existingIds.has(draft.id)
    ? draft.id : suggestId(canonical, existingIds);
  return {
    id, expression: canonical,
    marker: `<!-- claim ${id}: ${canonical} -->`,
    computed: computed + (number.isPct ? "%" : ""),
    reported: number.text + (number.isPct ? "%" : ""),
    matches: computed === number.text,
  };
}
