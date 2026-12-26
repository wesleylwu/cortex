# Build the study workspace into the extension

**Historical decision.** [ADR 0005](0005-website-study-workspace.md) supersedes the workspace placement. The extension dashboard remains available during migration.

Students need a wide reader and a library before Cortex has a standalone website. Keep Canvas selection and the side panel in a WXT extension, open the dashboard and reader in a full tab, and share React and TypeScript components through a pnpm workspace for eventual web reuse.

Keep one Python FastAPI backend in the same repository. The extra language and API contract are worthwhile for access to document extraction and OCR libraries as we encounter difficult course materials.
