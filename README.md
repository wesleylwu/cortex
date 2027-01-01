# Cortex

Cortex turns selected Canvas course materials, PDFs, and pasted notes into study guides with citations. Use the Chrome extension to select materials from UCR Canvas and the web workspace to create, organize, and read guides. You can create outlines on your device or opt in to Gemini generation with approved public or synthetic material.

## Tech stack

| Component | Stack |
| --- | --- |
| Web workspace | Next.js, React, TypeScript, Tailwind CSS |
| Chrome extension | WXT, React, TypeScript, PDF.js |
| Auth and storage | Supabase Auth and Postgres, IndexedDB via Dexie |
| Generation API | Python, FastAPI, SQLite, Google Gemini |

## Run locally

Use Node.js 22 and pnpm 10. Run commands from the repository root. If pnpm is unavailable, use `npx -y pnpm@10` in its place.

```sh
pnpm install
pnpm web
```

Open [localhost:3000](http://localhost:3000). To sign in and use the workspace, configure [Supabase and pilot access](apps/web/README.md#private-pilot).

**Try the Chrome extension offline.** Run `pnpm build`, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**. Select `apps/extension/.output/chrome-mv3`. From the Cortex popup, choose **Practice course**, **Extract content**, then **Create offline outline**. The practice course uses fictional materials and runs without accounts or API keys.

**Enable optional Gemini generation.** Install uv and run `pnpm gemini`. Set `GEMINI_API_KEY` for the API process or enter it at the prompt. For web generation, follow the [shared secret setup](apps/web/README.md#create-a-study-guide).

## Development checks

| Command | What it checks |
| --- | --- |
| `pnpm check` | Web and extension TypeScript |
| `pnpm test:web` | Browser tests with a simulated provider. Requires Chrome, uv, and [Playwright Chromium setup](apps/web/README.md). |
| `uv run --directory apps/api python -m unittest` | API tests |

See the [extension guide](docs/extension.md) for packaged extension tests and Canvas workflows.

## Documentation

[Web setup](apps/web/README.md) · [Architecture](docs/architecture/overview.md) · [Privacy](docs/architecture/privacy.md) · [Roadmap](docs/roadmap/milestones.md)
