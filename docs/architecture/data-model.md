# Data model

This is a conceptual model. Field names and database migrations remain open.

| Record | Identity and relationships |
| --- | --- |
| Course | Class in an academic term. Canvas origin and course ID identify the class associated with a Canvas selection. |
| Folder | Student-owned, top-level location in the library with a name unique to that library regardless of letter case. |
| Selection | A student's chosen resources for a study guide. A Canvas selection is scoped to one course. |
| Resource | Course item, document, page, upload or pasted text. Preserve parent links independently so several pages can point to the same item. |
| Source revision | Identity, content fingerprint, optional modification time and safe source locator for the material used. A new revision leaves earlier citations intact. |
| Generation job | One logical request with selection snapshot, stage, checkpoints, usage, errors and result. Retries refer to the same job. |
| Study guide | Belongs to a student and can live in one folder in that student's library. A guide without a folder lives directly in the library. Tracks title, favorite, pin, last opened time, original version, current version and trash state. |
| Guide version | Ordered sections with evidence references and provenance. Retain prior versions through updates and unresolved editing conflicts. |
| Citation | Connects a claim to a source revision, supporting excerpt and available page or slide locator. |
| Annotation | A note or highlight anchored to a passage and version. Carry forward only on a confident match. |
| Progress | Reading location and independent section assessments. |

## Invariants

- Count a resource once per selection even when it has several parents. Stop traversal on cycles. Avoid merging distinct files based on title alone.
- A missing or skipped resource cannot support a citation. Preserve the evidence associated with each version.
- Synchronize account-owned guide and folder data and deletions. Preserve both sides of ambiguous conflicts. Prevent stale offline copies from silently restoring deleted work.
- Deleting a folder moves its guides directly into the library. Moving a guide preserves its sources and citation evidence.
- Keep the original guide available through edits. Permanent deletion covers related versions, annotations and associated cached content owned solely by that guide.
