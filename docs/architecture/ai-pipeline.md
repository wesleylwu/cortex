# AI pipeline

## Current behavior

1. The extension collects Canvas page text and supported embedded document references. Local PDFs use the same PDF.js parser as downloaded files. The side panel previews page or slide text, flags missing text and asks before continuing with partial coverage.
2. Offline outlines select passages in source order using depth and instruction keywords. This path runs in Chrome for practice, local and Canvas sources.
3. The optional Gemini path accepts the bundled practice sources. After confirmation, the extension posts passage IDs and settings to `/practice/generate`. FastAPI resolves the IDs to fixed fictional passages and sends those passages and instructions to Gemini. The server keeps the key. The fixture provider exercises the same path without a live request.
4. The API validates the returned JSON, indexes, quoted excerpts and passage coverage. The extension checks the quotes against extracted text and assigns original page or slide locations. A matching quotation alone cannot establish whether the claim follows from it.
5. The reader opens the generated guide in a full tab. A session ends when Chrome closes. Canceling the browser request may leave provider processing in progress.

In **Study PDFs**, the extension instead posts confirmed public or synthetic page text and settings to `/pdf/generate`. Each page has a document number and page number so duplicate filenames remain distinct. Requests are limited to 30 pages and 60,000 characters. The same validation and reader apply.

## Planned production pipeline

1. Freeze the selection, settings and instructions for this job. Report duplicate, missing and unreadable items. Require explicit acceptance of partial coverage.
2. Estimate usage and time for large jobs. Check allowances and the global budget. If limited, show the reset time and let the student reduce the request.
3. Collect permitted material and retain source and location mappings. Start with native document inputs. Introduce Python extraction or OCR where tests expose gaps. Flag illegible figures, tables or equations.
4. For large selections, process bounded groups with source references, then combine related concepts in topic or course order. Track coverage against the selection. Explicitly report omissions.
5. Produce structured sections with claim references. Treat document instructions as quoted material. Label optional supplemental explanations separately. Preserve disagreements with evidence from both sources.
6. Resolve references against the source revision, verify excerpts and assess whether the evidence supports each claim. Retry unsupported passages within a bounded budget. Remove or visibly flag unresolved claims. Never invent an excerpt or locator.
7. Save the version, usage and coverage report. Notify the student and clean up temporary content. Apply the same evidence checks on section regeneration.

## Recovery

Checkpoint completed stages. On temporary failure, retry within a limit and resume the same job. Record provider costs separately from student allowance so replay does not double-charge the student. Stop scheduling work after cancellation. Surface a recoverable error if browser collection needs renewed access.

## Evaluation

Compare providers on correct page or slide references, claim support, material coverage, conflict handling, diagram interpretation, latency and actual cost. Include deliberately incorrect claims in verification fixtures. A valid link alone does not establish support.
