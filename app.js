import { apply, check, discover, findClaims, parseCSV, tag, untaggedNumbers } from "./src/claimpatch.js";
import { SAMPLE_CSV, SAMPLE_REPORT } from "./sample/samples.js";
import { canPrepareOnDevice, draftClaimTag, hybridStatusMessage, prepareOnDevice } from "./src/hybridAssistant.js";
import { checkHybridDraft } from "./src/hybridDraft.js";

const $ = (id) => document.getElementById(id);
const csvBox = $("csv"), reportBox = $("report"), statusEl = $("status");
let preview = null;      // last check result; apply enforces it
let lastLog = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const say = (msg, kind = "") => { statusEl.textContent = msg; statusEl.className = kind; };

function invalidate() {
  if (preview) say("Inputs changed since the last check. Apply will refuse until you check again.", "warn");
  render();
}

function loadSample() {
  invalidateHybridDraft();
  csvBox.value = SAMPLE_CSV;
  reportBox.value = SAMPLE_REPORT;
  preview = null; lastLog = null;
  $("btn-apply").disabled = true;
  for (const id of ["out-check", "out-discover", "out-apply"]) $(id).hidden = true;
  say("Sample loaded: a study report written before the last data update.");
  render();
}

async function runCheck() {
  try {
    preview = await check(reportBox.value, csvBox.value);
  } catch (e) {
    preview = null; say(e.message, "bad"); return;
  }
  const rows = preview.claims.map((c) => `
    <tr class="${c.status}">
      <td><code>${esc(c.id)}</code></td><td>${c.line}</td>
      <td><code>${esc(c.expression)}</code></td>
      <td>${esc(c.current ?? "—")}</td>
      <td>${c.status === "error" ? esc(c.error) : esc(c.computed)}</td>
      <td><span class="pill ${c.status}">${c.status === "ok" ? "matches" : c.status}</span></td>
    </tr>`).join("");
  $("claims").querySelector("tbody").innerHTML = rows || `<tr><td colspan="6">No claims yet. Use “Find untagged numbers” to link some.</td></tr>`;
  $("out-check").hidden = false;
  const { total, ok, stale, error } = preview.summary;
  $("btn-apply").disabled = stale === 0;
  say(`${total} claims: ${ok} match, ${stale} stale, ${error} need attention.`, stale || error ? "warn" : "good");
  render();
}

function runDiscover() {
  let found;
  try { found = discover(reportBox.value, csvBox.value); } catch (e) { say(e.message, "bad"); return; }
  $("found").innerHTML = found.length ? found.map((f, i) => `
    <li>
      <div><strong>${esc(f.text)}${f.end - f.start > f.text.length ? "%" : ""}</strong> on line ${f.line}
        <span class="ctx">…${esc(f.context)}…</span></div>
      <div class="row">
        <select data-i="${i}">${f.matches.map((m) => `<option>${esc(m)}</option>`).join("")}</select>
        <button data-link="${i}">Link as claim</button>
        ${f.ambiguous ? `<span class="pill stale">several calculations match</span>` : ""}
      </div>
    </li>`).join("") : "<li>No untagged numbers match a calculation on this data.</li>";
  $("found").querySelectorAll("button[data-link]").forEach((btn) => btn.addEventListener("click", () => {
    const i = Number(btn.dataset.link);
    const expr = $("found").querySelector(`select[data-i="${i}"]`).value;
    try {
      reportBox.value = tag(reportBox.value, found[i], expr);
      invalidateHybridDraft();
      say(`Linked ${found[i].text} to ${expr}.`, "good");
      runDiscover(); runCheck();
    } catch (e) { say(e.message, "bad"); }
  }));
  $("out-discover").hidden = false;
  say(`${found.length} untagged numbers match a calculation.`);
}

async function runApply() {
  if (!preview) return;
  const res = await apply(preview, reportBox.value, csvBox.value);
  $("out-apply").hidden = false;
  if (res.refused) {
    $("applied").innerHTML = `<p class="refused">${esc(res.refused)}</p>`;
    say(res.refused, "bad");
    return;
  }
  reportBox.value = res.report;
  invalidateHybridDraft();
  lastLog = res.log;
  $("applied").innerHTML = res.log.edits.length ? `<ul>${res.log.edits.map((e) =>
    `<li><code>${esc(e.id)}</code> line ${e.line}: <del>${esc(e.before)}</del> → <ins>${esc(e.after)}</ins> <span class="ctx">${esc(e.expression)}</span></li>`).join("")}</ul>
    <p class="hint">Report hash ${res.log.reportHashBefore.slice(0, 12)} → ${res.log.reportHashAfter.slice(0, 12)}, data hash ${res.log.dataHash.slice(0, 12)}.</p>`
    : "<p>Nothing to change.</p>";
  await runCheck();
  say(`Applied ${res.log.edits.length} fixes. A second check finds ${preview.summary.stale} stale claims.`, "good");
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Small Markdown renderer for the preview, with claims highlighted by status.
function render() {
  const status = new Map((preview?.claims || []).map((c) => [c.id, c.status]));
  let md = reportBox.value;
  const claims = findClaims(md).filter((c) => c.valueStart !== undefined).sort((a, b) => b.valueStart - a.valueStart);
  const marks = [];
  for (const c of claims) {
    const token = `\u0000${marks.length}\u0000`;
    marks.push(`<mark class="${status.get(c.id) || "unchecked"}" title="${esc(c.id + ": " + c.raw)}">${esc(c.valueText)}</mark>`);
    md = md.slice(0, c.valueStart) + token + md.slice(c.valueEnd);
  }
  md = md.replace(/<!--[\s\S]*?-->/g, "");
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\u0000(\d+)\u0000/g, (_, i) => marks[Number(i)]);
  const html = [];
  let list = false, para = [];
  const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  for (const line of md.split("\n")) {
    const h = line.match(/^(#{1,4})\s+(.*)$/), li = line.match(/^\s*[-*]\s+(.*)$/);
    if (h) { flush(); if (list) { html.push("</ul>"); list = false; } html.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`); }
    else if (li) { flush(); if (!list) { html.push("<ul>"); list = true; } html.push(`<li>${inline(li[1])}</li>`); }
    else if (!line.trim()) { flush(); if (list) { html.push("</ul>"); list = false; } }
    else para.push(line);
  }
  flush(); if (list) html.push("</ul>");
  $("rendered").innerHTML = html.join("\n");
}

async function readFile(input, box) {
  const file = input.files?.[0];
  if (!file) return;
  box.value = await file.text();
  input.value = "";
  invalidateHybridDraft();
  invalidate();
}

$("btn-check").addEventListener("click", runCheck);
$("btn-discover").addEventListener("click", runDiscover);
$("btn-apply").addEventListener("click", runApply);
$("btn-sample").addEventListener("click", loadSample);
$("btn-download-report").addEventListener("click", () => download("report.md", reportBox.value, "text/markdown"));
$("btn-download-log").addEventListener("click", () => lastLog && download("claim-patch-audit.json", JSON.stringify(lastLog, null, 2), "application/json"));
$("csv-file").addEventListener("change", (e) => readFile(e.target, csvBox));
$("report-file").addEventListener("change", (e) => readFile(e.target, reportBox));
for (const box of [csvBox, reportBox]) box.addEventListener("input", () => {
  invalidateHybridDraft();
  invalidate();
});
let hybridRequest = 0;
const hybridPolicy = $("hybrid-policy");

function showHybridPolicy() {
  const policy = hybridPolicy.value;
  $("hybrid-status").textContent = hybridStatusMessage(policy);
  $("hybrid-policy-help").textContent = policy === "device"
    ? "Device only keeps the draft prompt on this device. The Firebase audit records the route, source, prompt length and time."
    : "Hybrid can send the sentence and CSV column names to Gemini in the cloud. The Firebase audit records the route, source, prompt length and time.";
}

function invalidateHybridDraft() {
  hybridRequest++;
  $("hybrid-output").hidden = true;
  $("hybrid-check").hidden = true;
  $("hybrid-where").hidden = true;
  $("hybrid-meta").textContent = "";
}

async function runHybridDraft() {
  const sentence = $("hybrid-sentence").value.trim();
  invalidateHybridDraft();
  const review = $("hybrid-check");
  const showReview = (message) => {
    review.textContent = message;
    review.hidden = false;
  };
  const numbers = untaggedNumbers(sentence);
  if (numbers.length !== 1) {
    showReview("Paste a sentence with one untagged number.");
    return;
  }
  let table;
  try { table = parseCSV(csvBox.value); } catch (error) { showReview(error.message); return; }
  const existingIds = new Set(findClaims(reportBox.value).map((claim) => claim.id));
  const request = hybridRequest;
  const policy = hybridPolicy.value;
  $("btn-hybrid-draft").disabled = true;
  $("hybrid-where").hidden = true;
  $("hybrid-meta").textContent = "Drafting…";
  try {
    const { text, source, sourceReported, route, audit } = await draftClaimTag({ sentence, columns: table.columns, policy });
    if (request !== hybridRequest) return;
    const attribution = `route: ${route} · source: ${source}${sourceReported ? "" : " (not reported by SDK; inferred from route)"}`;
    const where = $("hybrid-where");
    const kind = source === "on_device" ? "device" : source === "in_cloud" ? "cloud" : "unknown";
    where.className = `where ${kind}`;
    where.textContent = kind === "device" ? "Ran on this device (Gemini Nano)"
      : kind === "cloud" ? "Ran in the cloud (Gemini)" : "Inference location not reported";
    where.hidden = false;
    $("hybrid-meta").textContent = `${attribution} · audit pending`;
    void audit.then((saved) => {
      if (request === hybridRequest) {
        $("hybrid-meta").textContent = `${attribution} · ${saved ? "audit saved" : "audit unavailable"}`;
      }
    });
    try {
      const draft = checkHybridDraft(text, numbers[0], table, existingIds);
      showReview(draft.matches
        ? `Calculation matches ${draft.computed}. Confirm it describes the sentence before inserting the tag.`
        : `Calculation gives ${draft.computed}. The sentence says ${draft.reported}. Review before inserting.`);
      $("hybrid-output").hidden = false;
      $("hybrid-output").textContent = draft.marker;
    } catch (error) {
      showReview(error.message);
    }
  } catch {
    if (request === hybridRequest) {
      $("hybrid-meta").textContent = "";
      showReview(policy === "device"
        ? "Device-only draft unavailable. Prepare the on-device model and try again."
        : "Draft unavailable. Check the Firebase setup and try again.");
    }
  } finally {
    $("btn-hybrid-draft").disabled = false;
  }
}

showHybridPolicy();
hybridPolicy.addEventListener("change", () => {
  invalidateHybridDraft();
  showHybridPolicy();
});
const prepareButton = $("btn-hybrid-prepare");
prepareButton.hidden = !canPrepareOnDevice();
prepareButton.addEventListener("click", async () => {
  const status = $("hybrid-status");
  prepareButton.disabled = true;
  status.textContent = "Preparing the on-device model…";
  try {
    const ready = await prepareOnDevice((fraction) => {
      status.textContent = `Preparing the on-device model… ${Math.round(fraction * 100)}%`;
    });
    status.textContent = ready
      ? "On-device model ready. The next draft shows the inference source used."
      : hybridStatusMessage(hybridPolicy.value);
  } catch {
    status.textContent = "The on-device model could not be prepared.";
  } finally {
    prepareButton.disabled = false;
  }
});
$("btn-hybrid-draft")?.addEventListener("click", runHybridDraft);
$("hybrid-sentence").addEventListener("input", invalidateHybridDraft);

loadSample();
