// Claim Patch core: keep the numbers in a Markdown report in step with the CSV
// they were calculated from. Pure functions plus WebCrypto hashing, so the same
// module runs in the browser and under `node --test`.
//
// A claim is a number in the report followed by an invisible marker:
//   Group A averaged **72.4**<!-- claim avg_a: mean(score) where group = A | round 1 -->
// The marker says how the number is calculated. Markdown renderers hide it.

const NUMBER = String.raw`-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const MARKER = /<!--\s*claim\s+([A-Za-z0-9_.-]+)\s*:\s*([\s\S]*?)-->/g;
const FUNCS = new Set(["count", "sum", "mean", "median", "min", "max", "share"]);

// ---------- CSV ----------

export function parseCSV(text) {
  const rows = [];
  let field = "", row = [], quoted = false;
  const src = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (!nonEmpty.length) throw new Error("CSV is empty");
  const columns = nonEmpty[0].map((c) => c.trim());
  const records = nonEmpty.slice(1).map((r) =>
    Object.fromEntries(columns.map((c, i) => [c, (r[i] ?? "").trim()])));
  return { columns, rows: records };
}

const toNumber = (v) => {
  const s = String(v).replace(/,/g, "").replace(/%$/, "").trim();
  return s === "" || Number.isNaN(Number(s)) ? null : Number(s);
};

// ---------- claim expressions ----------

export function parseExpr(raw) {
  const [body, ...pipes] = raw.split("|").map((s) => s.trim());
  const m = body.match(/^([a-z]+)\s*\(\s*([^)]*?)\s*\)\s*(?:where\s+([\s\S]+))?$/i);
  if (!m) throw new Error(`cannot read "${body}" (expected e.g. mean(score) where group = A)`);
  const fn = m[1].toLowerCase();
  if (!FUNCS.has(fn)) throw new Error(`unknown function "${fn}"`);
  const column = m[2] === "*" ? "" : m[2];
  if (!["count", "share"].includes(fn) && !column) throw new Error(`${fn}() needs a column`);
  const filters = m[3] ? m[3].split(/\s+and\s+/i).map(parseFilter) : [];
  let round = null;
  for (const p of pipes) {
    const r = p.match(/^round\s+(\d+)$/i);
    if (!r) throw new Error(`unknown option "${p}"`);
    round = Number(r[1]);
  }
  return { fn, column, filters, round };
}

function parseFilter(text) {
  const m = text.trim().match(/^([A-Za-z0-9_ .-]+?)\s*(>=|<=|!=|=|>|<)\s*(.+)$/);
  if (!m) throw new Error(`cannot read filter "${text}"`);
  return { column: m[1].trim(), op: m[2], value: m[3].trim().replace(/^["']|["']$/g, "") };
}

export function formatExpr({ fn, column, filters, round }) {
  let s = `${fn}(${column})`;
  if (filters.length) s += " where " + filters.map((f) => `${f.column} ${f.op} ${f.value}`).join(" and ");
  if (round !== null && round !== undefined) s += ` | round ${round}`;
  return s;
}

function matches(row, f) {
  const a = row[f.column];
  const an = toNumber(a), bn = toNumber(f.value);
  if (["=", "!="].includes(f.op)) {
    const eq = an !== null && bn !== null ? an === bn : String(a) === f.value;
    return f.op === "=" ? eq : !eq;
  }
  if (an === null || bn === null) return false;
  return { ">": an > bn, "<": an < bn, ">=": an >= bn, "<=": an <= bn }[f.op];
}

export function evaluate(expr, table) {
  const cols = new Set(table.columns);
  for (const c of [expr.column, ...expr.filters.map((f) => f.column)].filter(Boolean)) {
    if (!cols.has(c)) throw new Error(`column "${c}" is not in the CSV`);
  }
  const rows = table.rows.filter((r) => expr.filters.every((f) => matches(r, f)));
  if (expr.fn === "count") return rows.length;
  if (expr.fn === "share") {
    if (!table.rows.length) throw new Error("share() of an empty table");
    return (100 * rows.length) / table.rows.length;
  }
  const values = rows.map((r) => toNumber(r[expr.column])).filter((v) => v !== null);
  if (!values.length) throw new Error(`no numeric values for ${formatExpr(expr)}`);
  const sorted = [...values].sort((a, b) => a - b);
  switch (expr.fn) {
    case "sum": return values.reduce((a, b) => a + b, 0);
    case "mean": return values.reduce((a, b) => a + b, 0) / values.length;
    case "min": return sorted[0];
    case "max": return sorted[sorted.length - 1];
    case "median": {
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }
  }
  throw new Error(`unsupported function ${expr.fn}`);
}

// Render `value` in the style of `like` (thousands separators, decimals).
export function formatLike(like, value, round) {
  const decimals = round ?? ((like.split(".")[1] || "").length);
  let out = (Math.round(value * 10 ** decimals) / 10 ** decimals).toFixed(decimals);
  if (Object.is(Number(out), -0)) out = out.replace(/^-/, "");
  if (/\d,\d{3}/.test(like)) {
    const [i, d] = out.split(".");
    out = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (d ? "." + d : "");
  }
  return out;
}

// ---------- claims in a report ----------

export function findClaims(report) {
  const claims = [];
  const seen = new Set();
  for (const m of report.matchAll(MARKER)) {
    const markerStart = m.index;
    const before = report.slice(0, markerStart);
    const v = before.match(new RegExp(`(${NUMBER})(%?)([*_\`]*)\\s*$`));
    const line = before.split("\n").length;
    const claim = { id: m[1], raw: m[2].trim(), line, markerStart, markerEnd: markerStart + m[0].length };
    if (seen.has(claim.id)) claim.error = `duplicate claim id "${claim.id}"`;
    seen.add(claim.id);
    if (!v) claim.error ??= "no number directly before the claim marker";
    else {
      claim.valueText = v[1];
      claim.valueStart = markerStart - v[0].length;
      claim.valueEnd = claim.valueStart + v[1].length;
    }
    try { claim.expr = parseExpr(claim.raw); } catch (e) { claim.error ??= e.message; }
    claims.push(claim);
  }
  return claims;
}

export async function sha256(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Check every claim; the result doubles as the preview that `apply` enforces.
export async function check(report, csvText) {
  const table = parseCSV(csvText);
  const results = findClaims(report).map((c) => {
    const base = { id: c.id, line: c.line, expression: c.raw, current: c.valueText ?? null };
    if (c.error) return { ...base, status: "error", error: c.error };
    try {
      const value = evaluate(c.expr, table);
      const computed = formatLike(c.valueText, value, c.expr.round);
      return {
        ...base, status: computed === c.valueText ? "ok" : "stale", computed, exact: value,
        span: [c.valueStart, c.valueEnd],
      };
    } catch (e) {
      return { ...base, status: "error", error: e.message };
    }
  });
  return {
    reportHash: await sha256(report),
    dataHash: await sha256(csvText),
    claims: results,
    summary: {
      total: results.length,
      ok: results.filter((r) => r.status === "ok").length,
      stale: results.filter((r) => r.status === "stale").length,
      error: results.filter((r) => r.status === "error").length,
    },
  };
}

// Write the corrections a preview proposed, but only if neither the report nor
// the data changed since that preview. Returns the new report and an audit log.
export async function apply(preview, report, csvText, { now = new Date() } = {}) {
  const reportHash = await sha256(report);
  const dataHash = await sha256(csvText);
  const refusals = [];
  if (reportHash !== preview.reportHash) refusals.push("the report changed after the preview");
  if (dataHash !== preview.dataHash) refusals.push("the data changed after the preview");
  if (refusals.length) {
    return { applied: false, report, refused: `Refused: ${refusals.join(" and ")}. Run the check again.` };
  }
  const edits = preview.claims.filter((c) => c.status === "stale");
  let out = report;
  for (const e of [...edits].sort((a, b) => b.span[0] - a.span[0])) {
    if (out.slice(e.span[0], e.span[1]) !== e.current) {
      return { applied: false, report, refused: `Refused: claim ${e.id} no longer reads ${e.current}.` };
    }
    out = out.slice(0, e.span[0]) + e.computed + out.slice(e.span[1]);
  }
  return {
    applied: edits.length > 0,
    report: out,
    log: {
      at: now.toISOString(),
      reportHashBefore: reportHash,
      reportHashAfter: await sha256(out),
      dataHash,
      edits: edits.map((e) => ({ id: e.id, line: e.line, expression: e.expression, before: e.current, after: e.computed })),
    },
  };
}

// ---------- discover: link untagged numbers to the data ----------

const MAX_GROUPS = 12;

export function candidateExpressions(table) {
  const numeric = table.columns.filter((c) => {
    const vals = table.rows.map((r) => r[c]).filter((v) => v !== "");
    return vals.length && vals.every((v) => toNumber(v) !== null);
  });
  const categorical = table.columns.filter((c) => {
    if (numeric.includes(c)) return false;
    const distinct = new Set(table.rows.map((r) => r[c]));
    // A column that is unique per row is an identifier, not a grouping.
    return distinct.size > 1 && distinct.size <= MAX_GROUPS && distinct.size < table.rows.length;
  });
  const filterSets = [[]];
  for (const c of categorical) {
    for (const v of new Set(table.rows.map((r) => r[c]))) {
      // A filter that keeps one row just reads a cell back; it is not a summary.
      if (table.rows.filter((r) => r[c] === v).length > 1) filterSets.push([{ column: c, op: "=", value: v }]);
    }
  }
  const out = [];
  for (const filters of filterSets) {
    out.push({ fn: "count", column: "", filters, round: null });
    if (filters.length) out.push({ fn: "share", column: "", filters, round: null });
    for (const col of numeric) {
      for (const fn of ["sum", "mean", "median", "min", "max"]) out.push({ fn, column: col, filters, round: null });
    }
  }
  return out;
}

export function untaggedNumbers(report) {
  const tagged = findClaims(report).filter((c) => c.valueStart !== undefined)
    .map((c) => [c.valueStart, c.markerEnd]);
  const insideMarker = [...report.matchAll(/<!--[\s\S]*?-->/g)].map((m) => [m.index, m.index + m[0].length]);
  const protectedSpans = [...tagged, ...insideMarker];
  return [...report.matchAll(new RegExp(`(?<![\\w.])(${NUMBER})(%?)(?![\\w])`, "g"))]
    .filter((match) => !protectedSpans.some(([start, end]) => match.index >= start && match.index < end))
    .map((match) => ({text: match[1], start: match.index,
      end: match.index + match[0].length, isPct: match[2] === "%"}));
}

// Numbers in the report that are not already claims, each with the calculations
// from the CSV that reproduce it at the precision it is written with.
export function discover(report, csvText) {
  const table = parseCSV(csvText);
  const candidates = candidateExpressions(table).map((expr) => {
    try { return { expr, value: evaluate(expr, table) }; } catch { return null; }
  }).filter(Boolean);
  const found = [];
  for (const {text, start, end, isPct} of untaggedNumbers(report)) {
    if (/^(19|20)\d\d$/.test(text)) continue; // years are rarely calculated claims
    const hits = candidates.filter(({ expr, value }) => {
      if (isPct !== (expr.fn === "share")) return false;
      // A whole number in prose is only a lead when the calculation is whole too;
      // otherwise "6 weeks" would match any mean that rounds to 6.
      if (!text.includes(".") && Math.abs(value - Math.round(value)) > 1e-9) return false;
      return formatLike(text, value) === text;
    });
    if (!hits.length) continue;
    const line = report.slice(0, start).split("\n").length;
    const score = (e) => e.filters.length * 2 + (["min", "max"].includes(e.fn) ? 1 : 0);
    hits.sort((a, b) => score(a.expr) - score(b.expr));
    found.push({
      text, line, start, end,
      context: report.slice(Math.max(0, start - 40), start + text.length + 20).replace(/\s+/g, " "),
      matches: hits.slice(0, 5).map((h) => formatExpr(h.expr)),
      ambiguous: hits.length > 1,
    });
  }
  return found;
}

export function suggestId(expression, existing) {
  const base = expression.replace(/\|.*$/, "").replace(/where/g, "").replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_|_$/g, "").toLowerCase().slice(0, 40) || "claim";
  let id = base, n = 2;
  while (existing.has(id)) id = `${base}_${n++}`;
  return id;
}

// Insert a claim marker after a discovered number.
export function tag(report, found, expression, id) {
  const existing = new Set(findClaims(report).map((c) => c.id));
  const claimId = id || suggestId(expression, existing);
  if (existing.has(claimId)) throw new Error(`claim id "${claimId}" already exists`);
  if (report.slice(found.start, found.end).replace(/%$/, "") !== found.text) {
    throw new Error("the report changed; run discover again");
  }
  const marker = `<!-- claim ${claimId}: ${expression} -->`;
  return report.slice(0, found.end) + marker + report.slice(found.end);
}
