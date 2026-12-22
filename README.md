# Cortex

Cortex is a planned Chrome extension for building cited study guides directly from Canvas Modules. Select lectures, readings and linked slides together, add study instructions and open the result in a full browser tab.

**Status** — The extension includes UCR Canvas Modules selection, a Chrome side panel and a full-tab sample dashboard and reader. The panel has been tested on fictional courses. Live panel validation, extraction, persistent storage and AI generation are pending. [Track implementation](https://github.com/wesleylwu/cortex/issues).

## Run the extension

1. With Node 22 and pnpm 10, run `pnpm install` and `pnpm build`. If needed, substitute `npx -y pnpm@10` for `pnpm`.
2. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select `apps/extension/.output/chrome-mv3`.
3. Click Cortex in the extensions menu and choose **Open dashboard**. Select **Explore sample guides** to try search, favorites, reading and citations. The example library uses fictional data and resets on reload.

## Try selection on UCR Canvas

After rebuilding, reload Cortex in `chrome://extensions` and refresh the course Modules page on `elearn.ucr.edu`. Choose **Study with Cortex**. Check an item, verify the mixed state of its module, then try the module checkbox and **Select all loaded**. Expand modules if their items have not loaded. Verify normal links still work after **Exit study mode**.

Selections stay in memory while the page is open. **Clear** or a refresh resets them. This build focuses on Canvas pages, files and inline materials. It identifies embedded Google Slides and Docs from the Canvas page markup without opening a tab or reading the presentation contents. External launches and standalone off-site links are out of scope. When an item's type is only available from Canvas metadata, Cortex can exclude it after selection.

## Side panel

Choose **Study with Cortex** on Modules to open the Chrome side panel. Use **Open panel** to reopen it without leaving selection mode. Select resources in Canvas, review embedded materials and remove items or clear the selection from the panel.

Choose a template, add study instructions and expand **Guide settings** to adjust detail, order, included sections and supplemental explanations. Selections and settings live in memory on the originating Modules tab. Closing the panel preserves them. Reloading or closing that tab resets them. No data is sent to AI and generation is disabled.

To test the packaged panel with fictional courses, install Playwright Chromium via `pnpm --dir apps/extension exec playwright install chromium --no-shell` and run `node apps/extension/tests/sidepanel.mjs` after building.

## Run the prototype

Use Node 22 and pnpm 10. If pnpm is unavailable, replace `pnpm` with `npx -y pnpm@10`.

```sh
pnpm install
pnpm prototype
```

Open the local Vite URL. Compare dashboard layouts with the arrow keys or append `?variant=A`, `?variant=B` or `?variant=C`. Choose **New guide → Study with Cortex → Lecture notes** to include a linked slide deck. Generate a sample guide and click citation 2 to inspect the slide.

This preview uses fictional data and in-memory state. Reloading resets changes. Instructions do not change the sample text. No API key or Canvas login is needed.

## Development checks


- After building, run `node apps/extension/tests/canvas.mjs` for selection tests. The test intercepts browser requests and supplies fictional markup.

- `pnpm check` checks TypeScript. After building, run `node apps/extension/tests/workspace.mjs` with Chrome installed to exercise the packaged UI in an isolated browser. The design prototype stays outside the extension build.
- With uv installed, `pnpm api` starts FastAPI on loopback. Check `http://127.0.0.1:8000/health`. The prototype runs independently.

## Start here

- [Product vision](docs/product/vision.md) and [glossary](GLOSSARY.md)
- [Requirements](docs/product/requirements.md) and [user flows](docs/product/user-flows.md)
- [Design system](docs/design/design-system.md) and [screen behavior](docs/design/screens.md)
- [Architecture](docs/architecture/overview.md), [data model](docs/architecture/data-model.md), [AI pipeline](docs/architecture/ai-pipeline.md) and [privacy](docs/architecture/privacy.md)
- [Decision records](docs/adr/) and [implementation milestones](docs/roadmap/milestones.md)

Start development with a fictional course and mock responses. Keep real student data, credentials and course files out of the repository.
