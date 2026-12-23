# Implementation milestones

## Current priority · December 22, 2026

**Implemented locally — [Step 7, standalone PDF generation](https://github.com/wesleylwu/cortex/issues/15).** The quarter ended and course pages are unavailable. We tested the guide workflow with synthetic PDFs so development can continue between terms. Keep Canvas as the primary integration. Revisit this sequencing decision when an authorized course is available for [live validation](https://github.com/wesleylwu/cortex/issues/16).

Step 7 tests use fictional PDFs and a simulated provider. They check that changing a passage changes the request, citations resolve to the correct document and page, and declining consent prevents transmission. Keep offline outlines available. Review privacy and provider terms before enabling real coursework.

## M1 — Generate and verify one guide

| Work | Verified | Remaining |
| --- | --- | --- |
| [#1 Prototype](https://github.com/wesleylwu/cortex/issues/1) | Five screens, Workspace layout approved, keyboard and narrow-screen checks | Broader visual and conflicting-source fixtures |
| [#2 Selection and panel](https://github.com/wesleylwu/cortex/issues/2) | Live UCR selection reported working. Panel synchronization, removal and course isolation passed in fixtures. | Live panel checks in #16 |
| [#3 Step 5 extraction](https://github.com/wesleylwu/cortex/issues/3) | Local PDF text, Canvas page text, one level of inline documents, deduplication, failure reporting and partial consent | Live downloads in #16. OCR and visual interpretation in #7. |
| [#4 Step 6 generation](https://github.com/wesleylwu/cortex/issues/4) | Real Gemini guide from fictional lecture notes. Simulated provider covered all six passages. Offline outlines work with local files. | Arbitrary extracted passages in #15 |
| [#5 Reader and evidence](https://github.com/wesleylwu/cortex/issues/5) | Clickable citations, exact excerpt checks and missing coverage checks | Detect an unsupported claim paired with a genuine excerpt |

**M1 exit check** — The individual paths work on fixtures. The complete live flow from a UCR selection to a verified guide remains untested. Keep that distinction in release notes.

## M2 — Return to a saved library

The dashboard currently reads session storage. Search and favorites work during use. Restart recovery, persistent edits and term organization are pending. The practice course accepts local PDFs. General external launches are deferred. Templates and detail settings are wired, with coverage and conflict tests remaining.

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
