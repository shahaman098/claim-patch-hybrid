# Devpost submission: Claim Patch

This draft describes the original deterministic Claim Patch project. See [the BuildHybridAI submission notes](SUBMISSION.md) for the Firebase entry.

## Title

Claim Patch

## Tagline

Keep every number in your report in step with the data it came from.

## Description

**The problem.** Reports, theses, project updates and blog posts quote numbers from a dataset. Then the data changes: a late response, a corrected row, a new week. Some numbers in the text are now wrong, and nobody knows which. Re-reading the whole report is slow, and regenerating it with an AI writer rewrites sentences you never wanted touched.

**What it does.** Claim Patch turns the numbers in a Markdown report into checked claims. Each claim carries its calculation in an invisible comment, such as `mean(score) where group = C | round 1`. One click recalculates every claim from the CSV and shows which match and which are stale. A second click fixes only the stale ones, at the precision they were written with, and leaves every other character alone.

**Why you can trust it.**
- Preview, then apply: apply refuses if the report or the data changed since the preview (SHA-256 of both).
- Only stale values change, and only if their text is still what the preview saw.
- Running it again on unchanged inputs changes nothing.
- Every apply produces a downloadable audit log.
- "Find untagged numbers" suggests calculations for plain numbers already in the text, so an existing report can be brought under control without retyping it. A suggestion is a lead; you choose.

**Privacy.** Everything runs in the browser. Nothing is uploaded.

## How we built it

A dependency-free JavaScript module holds the engine: a CSV parser, a small expression language (count, share, sum, mean, median, min, max, filters, rounding), precision-preserving formatting, and WebCrypto hashing. The browser app is plain HTML, CSS and JavaScript. Node's built-in test runner covers the engine.

The idea came from HackForge, my hackathon idea pipeline. It generated candidates for this challenge, ran blind judging (Claim Patch got all six votes), and red-teamed the winner. The red team's three conditions shaped the build: several independent claims in one realistic report, refusal when inputs change between preview and apply, and a narrow, honest scope.

## Challenges

- Deciding when two numbers "match": `75.3` and `75.31` should, `6` and `6.4` should not. Claims compare at the precision they are written with.
- Keeping discovery honest: early versions matched "Week 6" to a mean. Identifier columns, single-row filters and rounded whole numbers are now excluded.

## What's next

Multiple CSVs, a command-line version for CI (fail a build when a report goes stale), and other formats such as LaTeX and Jupyter.

## Built with

javascript, html, css, webcrypto, node.js

## Links

- Live demo: https://shahaman098.github.io/claim-patch/
- Code: https://github.com/shahaman098/claim-patch

## Demo video script (about 2 minutes)

1. (0:00) "This report was written before the data's last update. Which numbers are wrong now?"
2. (0:15) Press Check: six claims, two stale, shown in the table and highlighted in the rendered report.
3. (0:40) Press Find untagged numbers: `94` matches `max(score)`. Link it; it becomes a claim.
4. (1:00) Press Apply: two values change, nothing else. Show the audit log.
5. (1:20) Add a row to the CSV and press Apply without checking: refused.
6. (1:35) Check again, apply again: the report is current. "Narrow, verifiable, runs in your browser."
