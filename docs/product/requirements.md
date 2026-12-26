# Product requirements

These requirements describe the longer-term product. [Step 8](https://github.com/wesleylwu/cortex/issues/17) and its [delivery roadmap](../roadmap/milestones.md) define the current scope.

## Website and Canvas companion

Students can use the website for PDFs and pasted text without installing the extension. Canvas users can generate from the side panel or choose **Continue on Cortex** for a prefilled website draft. Verify the destination and account before local transfer. Require informed approval before sending materials for hosted processing.

Offer a private, free library with grid and list views, course and term filters, favorites, pins and 30-day trash recovery. Keep generated guides available offline. Provide a responsive reader with collapsible contents and evidence. Retire the extension dashboard only after the website can create, save and reopen guides.

Defer expanded link traversal, additional formats and visual interpretation in R3–R4, editing and regeneration in R11–R12, and exports in R13. Keep reading and study progress in scope.

## Collect materials

- R1. Show **Study with Cortex** on supported Canvas Modules pages. Activate checkboxes and the side panel on demand. Leaving selection mode restores the page.
- R2. Select items, modules or the whole course Modules list. Show partial selection and preserve choices across modules. Count each distinct resource once, even when linked through multiple parents.
- R3. Discover one level of nested resources automatically. Let students expand further on demand. Prevent link cycles. Keep page text independently selectable. Preselect supported lecture documents, leaving general sites and videos unchecked. Indicate unsupported formats.
- R4. Support PDFs, Canvas pages, external webpages, Google Slides and Docs, PowerPoint and Word files where accessible. Accept manual uploads, pasted text and URLs. Interpret embedded diagrams, graphs, equations and tables. Identify unreadable content.
- R5. Save selections and study instructions per course across browser restarts. Keep inaccessible items visible with a reason, retry, open or manual upload as appropriate. Require explicit confirmation to proceed with partial coverage.

## Generate a guide

- R6. Default to a comprehensive, topic-based guide. Offer course order, concise/standard/detailed depth, content toggles and free-form instructions. Presets include Comprehensive, Exam Prep, Cheat Sheet, Beginner Friendly and Custom. Presets remain editable.
- R7. Include an overview, learning objectives, concepts, terminology, explanations, relevant formulas and worked examples, connections between lectures, and practice questions with answers as appropriate to the subject.
- R8. Use the selected materials as the evidence boundary. Additional explanations require opt-in and a visible label. Cite both sides of contradictions. Check source identity, location and support for claims. Surface gaps and avoid invented references.
- R9. Before large jobs, estimate time, usage and applicable limits. Show actual stages, cancellation and completion notification. Resume interrupted work where possible. Never silently drop material. See the [AI pipeline](../architecture/ai-pipeline.md).

## Read and revise

- R10. Present a full-tab reader with a navigable outline, collapsible sources and notes, focus mode and clickable citations. Show excerpts, resource titles, available page or slide numbers and original links. Open cached uploads when available.
- R11. Allow rich-text edits, highlights and personal notes. Distinguish student edits from supported claims. Preserve the original guide. Regenerate one section with undo, leaving other sections intact.
- R12. Offer simplify, deepen, add example, shorten and custom section instructions. Reopen a selection to add or remove materials. Flag changed sources on recheck and require an explicit update. Preserve old versions and carry annotations forward where anchors remain identifiable.
- R13. Export PDF, Markdown and clipboard text with citations. Track reading position automatically and self-assessed understanding separately.

## Manage a library

- R14. Offer search, recent guides, favorites, continue studying, course names and colors, and archiving by term. Use Canvas course and term data when available.
- R15. Support offline reading and signed-in backup. Merge independent changes safely and retain both conflicting versions. Allow trash recovery for 30 days or immediate permanent deletion. Propagate deletions across devices.
- R16. Allow preparation before sign-in. Require Google or email magic-link authentication for hosted generation. Display usage and reset timing. Keep saved guides readable when generation is unavailable. Provide account and data deletion controls.

See [screen behavior](../design/screens.md) and [privacy boundaries](../architecture/privacy.md).
