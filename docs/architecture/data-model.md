# Data model

This is a conceptual model. Field names and database migrations remain open.

| Record | Identity and relationships |
| --- | --- |
| Course | Student-owned class in an academic term with name, color and archive status. Manual courses need no Canvas ID. Recognize imported classes by Canvas origin and course ID without merging different terms. |
| Selection | A student's draft for a course, including chosen resources, instructions and settings. Keep drafts separate by user and course. |
| Resource | Course item, document, page, upload or pasted text. Preserve parent links independently so several pages can point to the same item. |
| Source revision | Identity, content fingerprint, optional modification time and safe source locator for the material used. A new revision leaves earlier citations intact. |
| Generation job | One logical request with selection snapshot, stage, checkpoints, usage, errors and result. Retries refer to the same job. |
| Study guide | Belongs to a student and course. Tracks title, favorite, pin, last opened time, original version, current version and trash state. |
| Guide version | Ordered sections with evidence references and provenance. Retain prior versions through updates and unresolved editing conflicts. |
| Citation | Connects a claim to a source revision, supporting excerpt and available page or slide locator. |
| Annotation | A note or highlight anchored to a passage and version. Carry forward only on a confident match. |
| Progress | Reading location and independent section assessments. |

## Invariants

- Count a resource once per selection even when it has several parents. Stop traversal on cycles. Avoid merging distinct files based on title alone.
- A missing or skipped resource cannot support a citation. Preserve the evidence associated with each version.
- Synchronize account-owned guide data and deletions. Preserve both sides of ambiguous conflicts. Prevent stale offline copies from silently restoring deleted work.
- Keep the original guide available through edits. Permanent deletion covers related versions, annotations and associated cached content owned solely by that guide.
