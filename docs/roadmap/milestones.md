# Implementation milestones

## Step 8 — Website and Canvas companion

[GitHub spec #17](https://github.com/wesleylwu/cortex/issues/17) defines the active scope. Start with the [Home design](../design/dashboard/Home.png). The website is planned. The working extension still uses Chrome session storage. Keep it available until website creation, saving and reading pass migration tests.

| Ticket | Depends on |
| --- | --- |
| [8.1 Website foundation and dashboard](https://github.com/wesleylwu/cortex/issues/18) | None |
| [8.2 Authentication and onboarding](https://github.com/wesleylwu/cortex/issues/19) | 8.1 |
| [8.3 Library and persistent storage](https://github.com/wesleylwu/cortex/issues/20) | 8.1, 8.2 |
| [8.4 Courses and personalized dashboard](https://github.com/wesleylwu/cortex/issues/21) | 8.3 |
| [8.5 Study guide creation](https://github.com/wesleylwu/cortex/issues/22) | 8.3 |
| [8.6 Study guide reader](https://github.com/wesleylwu/cortex/issues/23) | 8.3 |
| [8.7 Background AI generation](https://github.com/wesleylwu/cortex/issues/24) | 8.5 |
| [8.8 Chrome extension integration](https://github.com/wesleylwu/cortex/issues/25) | 8.2, 8.5, 8.6, 8.7 |
| [8.9 Cloud synchronization and offline access](https://github.com/wesleylwu/cortex/issues/26) | 8.4, 8.6 |
| [8.10 Private deployment and testing](https://github.com/wesleylwu/cortex/issues/27) | 8.8, 8.9 |

## Extension baseline

[Step 7](https://github.com/wesleylwu/cortex/issues/15) shipped in e44aba4. Tests with fictional PDFs and a simulated provider covered selected passages, consent, duplicate filenames and citations. Keep private coursework offline until an approved processing path exists.

| Work | Verified | Remaining |
| --- | --- | --- |
| [#1 Prototype](https://github.com/wesleylwu/cortex/issues/1) | Five screens, Workspace layout approved, keyboard and narrow-screen checks | Broader visual and conflicting-source fixtures |
| [#2 Selection and panel](https://github.com/wesleylwu/cortex/issues/2) | Live UCR selection reported working. Panel synchronization, removal and course isolation passed in fixtures. | Live panel checks in #16 |
| [#3 Step 5 extraction](https://github.com/wesleylwu/cortex/issues/3) | Local PDF text, Canvas page text, one level of inline documents, deduplication, failure reporting and partial consent | Live downloads in #16. OCR and visual interpretation in #7. |
| [#4 Step 6 generation](https://github.com/wesleylwu/cortex/issues/4) | Real Gemini guide from fictional lecture notes. Simulated provider covered all six passages. Offline outlines work with local files. | Live Canvas generation remains unverified |
| [#5 Reader and evidence](https://github.com/wesleylwu/cortex/issues/5) | Clickable citations, exact excerpt checks and missing coverage checks | Detect an unsupported claim paired with a genuine excerpt |

## Deferred work

Reopen the [UCR checklist](https://github.com/wesleylwu/cortex/issues/16) when a course is available. Use fictional fixtures in the meantime. Live Canvas validation remains separate from website pilot readiness.

Revisit broader document formats and visual interpretation (#7), advanced editing (#9), source updates (#10) and exports (#11) after Step 8. These historical issue numbers preserve context. Public registration, sharing and new study tools are outside this pilot. Cortex remains free.
