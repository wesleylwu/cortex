# Architecture

The monorepo contains a WXT Manifest V3 extension, one FastAPI service and shared React components. Use pnpm workspaces for TypeScript packages and manage Python dependencies separately. Add a web app when standalone access is needed.

## Current implementation

The extension uses React, TypeScript and CSS. The Canvas content script and Chrome side panel exchange selections for the active tab. The practice page uses the same extraction and reader components. PDF.js runs locally in a bundled worker. Generated guides use Chrome session storage. FastAPI runs on loopback and serves Gemini requests for practice sources and approved PDF text. A fixture server substitutes generated responses for repeatable tests.

## Target architecture

The table describes the intended production responsibilities. IndexedDB, Supabase and durable jobs remain planned.

| Component | Responsibilities |
| --- | --- |
| Canvas content script | Activate selection, resolve permitted course resources, observe module updates |
| Extension background and side panel | Coordinate browser access, drafts, collection, job status and notifications |
| Full-tab React workspace | Reader, library, editing, export and progress |
| IndexedDB via Dexie | Offline guide data, local drafts and pending changes |
| Python FastAPI service | Validate requests, process documents, coordinate durable jobs, call AI providers and account for usage |
| Supabase Auth and PostgreSQL | Account identity, access control and cloud synchronization |

Use TypeScript, Tailwind CSS, shadcn/ui, Lucide and Motion for the UI. Introduce Tiptap and KaTeX as editing and equation support arrive. Keep provider credentials in the backend. Share a documented API contract between Python and TypeScript.

## Integration boundaries

Match the configured HTTPS Canvas origin and course Modules route. Start with `elearn.ucr.edu`. Keep course IDs dynamic. Request additional host access only when needed. Inspect permitted browser content under the active student's session. Treat a successful mock run and a verified live integration as separate milestones.

The browser collects materials before the service takes ownership of a generation job. Collection may require an active session. Accepted jobs can proceed independently of the tab. See [AI pipeline](ai-pipeline.md), [privacy](privacy.md) and [data model](data-model.md).
