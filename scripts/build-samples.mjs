import { readFileSync, writeFileSync } from "node:fs";
const csv = readFileSync(new URL("../sample/results.csv", import.meta.url), "utf8");
const report = readFileSync(new URL("../sample/report.md", import.meta.url), "utf8");
writeFileSync(new URL("../sample/samples.js", import.meta.url),
  `// Generated from sample/results.csv and sample/report.md by scripts/build-samples.mjs\nexport const SAMPLE_CSV = ${JSON.stringify(csv)};\nexport const SAMPLE_REPORT = ${JSON.stringify(report)};\n`);
