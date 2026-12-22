# Implementation milestones

Begin with a clickable mock of all [five screens](../design/screens.md) for design review. Then connect each workflow end to end. The mock dashboard previews M2. This plan proposes issue boundaries for review before publishing to GitHub.

## M1 — Generate and verify one guide

- M1.1 Build the shared design components and fictional Canvas course. Include nested and duplicate links, broken resources, conflicting lectures, diagrams, tables, formulas, scans and unsupported claims.
- M1.2 Connect selection mode and the side panel to the fixture, then validate the UCR Modules route with authorized browser access. Depends on M1.1.
- M1.3 Collect PDFs, Canvas text and one level of linked documents. Report failures and deduplicate. Depends on M1.2.
- M1.4 Connect a local FastAPI service to mock generation and optional free-tier Gemini for safe fixtures. Support custom instructions. Depends on M1.3.
- M1.5 Render the full-tab guide with evidence previews and basic citation checks. Depends on M1.4.

**Exit test** — Select a PDF and a page linking to slides across two modules. Generate a focused guide from safe test data without manual file transfers. Check a citation against the original page. Confirm a broken link is reported and an intentionally unsupported claim is caught. Record UCR integration results separately.

## M2 — Return to a saved library

- M2.1 Persist drafts and guides locally and connect the dashboard, search, favorites and course organization.
- M2.2 Extend extraction to supported external documents and webpages. Add manual inputs, deeper expansion and visual-content checks.
- M2.3 Connect templates, ordering, detail controls and coverage reporting.

**Exit test** — Restart Chrome, reopen a guide offline and restore a separate unfinished selection. Verify each supported format with fixtures and exercise permission failures.

## M3 — Study and revise

- M3.1 Add editing, annotations, progress, section regeneration and undo.
- M3.2 Handle changed resources, guide versions and annotation recovery.
- M3.3 Export PDF, Markdown and clipboard content with citations.

**Exit test** — Edit a section, regenerate another and undo it. Update a source and inspect both versions. Confirm original evidence remains available and exports retain references.

## M4 — Distribute safely

- M4.1 Require hosted sign-in and isolate account data. Implement backup, offline conflict handling, trash recovery and deletion.
- M4.2 Add durable jobs, cancellation, usage accounting, quotas and budget enforcement.
- M4.3 Verify privacy controls, provider terms, failure recovery, accessibility and host permissions before external distribution.

**Exit test** — Resume an interrupted job without double-counting usage. Test conflicting offline edits, cross-account isolation, deletion, expiration, rate limits and disabled development bypass in a distributed build.

## Release sequence

Run local prototypes first. Gate a hosted classmate alpha on authentication, spending safeguards and an appropriate private-data path. Expand to beta after the full workflow passes. Prepare Chrome Web Store release after pilot feedback. Reuse the workspace for a standalone website later.

After specification approval, turn the milestone items into GitHub issues with acceptance criteria and dependencies. Apply the configured triage vocabulary. Flag unresolved decisions for human review.
