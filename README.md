# Cortex

Cortex helps students create cited study guides from Canvas materials and PDFs. The Chrome extension works today. The planned website will host the library and reader, with the extension handling Canvas selection and extraction.

**Status** — The extension includes UCR Canvas Modules selection, a Chrome side panel and a local handoff to the Cortex website. The panel has been tested on fictional courses. Local text extraction is available. Offline outlines and opt-in Gemini generation for the fictional practice course and public or synthetic PDFs are available. Live UCR extraction validation and durable storage are pending. [Track implementation](https://github.com/wesleylwu/cortex/issues).

**Current focus** — [Step 8 website and Canvas companion](https://github.com/wesleylwu/cortex/issues/17). Start with the [approved Home mockup](docs/design/dashboard/Home.png) and [delivery roadmap](docs/roadmap/milestones.md). The website is still in design. Generated guides currently last only for the Chrome session.

## Run the extension

1. With Node 22 and pnpm 10, run `pnpm install` and `pnpm build`. If needed, substitute `npx -y pnpm@10` for `pnpm`.
2. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select `apps/extension/.output/chrome-mv3`.
3. Click Cortex in the extensions menu and choose **Session guides**. Select **Explore sample guides** to try search, favorites, reading and citations. The example library uses fictional data and resets on reload.

## Try extraction without a Canvas account

Reload Cortex at `chrome://extensions`, open its popup and choose **Practice course**. Click **Extract content** with the default selections. Expect three readable sources, including page 2 of the reading and slide 3 of the deck. The restricted reading simulates an access failure. Choose **Clear all** and select a local PDF to test your own material.

The practice course runs offline using the extension's text extractor. It does not test live authentication, Canvas markup or Google permissions. Run `node apps/extension/tests/practice.mjs` after building and installing the test browser to check the offline flow.

## Try selection on UCR Canvas

After rebuilding, reload Cortex in `chrome://extensions` and refresh the course Modules page on `elearn.ucr.edu`. Choose **Study with Cortex**. Check an item, verify the mixed state of its module, then try the module checkbox and **Select all loaded**. Expand modules if their items have not loaded. Verify normal links still work after **Exit study mode**.

Selections stay in memory while the page is open. **Clear** or a refresh resets them. This build focuses on Canvas pages, files and inline materials. It identifies embedded Google Slides and Docs from the Canvas page markup without opening a tab. Downloads start only after you choose extraction. External launches and standalone off-site links are out of scope. When an item's type is only available from Canvas metadata, Cortex can exclude it after selection.

## Side panel

Choose **Study with Cortex** on Modules to open the Chrome side panel. Use **Open panel** to reopen it without leaving selection mode. Select resources in Canvas, review embedded materials and remove items or clear the selection from the panel.

Choose a template, add study instructions and expand **Guide settings** to adjust detail, order, included sections and supplemental explanations. Selections and settings live in memory on the originating Modules tab. Closing the panel preserves them. Reloading or closing that tab resets them. Use offline outlines for private coursework.

To test the packaged panel with fictional courses, install Playwright Chromium via `pnpm --dir apps/extension exec playwright install chromium --no-shell` and run `node apps/extension/tests/sidepanel.mjs` after building.

## Preview extracted text

Select resources, then choose **Extract content** in the side panel. Expand each result to check the text and its page or slide numbers. A source marked **Needs attention** remains visible even if other sources succeeded. Changing the selection clears the preview. The panel holds preview results in memory only.

Cortex reads Canvas page text from the selected page body and downloads selected PDFs through your UCR session. Chrome may request optional site access for Canvas file hosting and, for included Google embeds, Google Docs and its download hosts. Embedded Slides and Docs use their PDF export when available. No external launch tabs, AI credentials or API server are needed.

Each download is limited to 50 MB and 45 seconds. Text extraction uses a bundled PDF.js worker. Image-only scans, diagrams, locked downloads and published-only embeds may need a readable PDF copy. Text order can differ on multi-column pages. Check the source before relying on the preview.

Run `node apps/extension/tests/extraction.mjs` after building and installing the test browser. The test uses a temporary copy of the extension with optional permissions pre-granted and local fixtures for Canvas and Google downloads.

## Generate a guide

For Canvas guides, start the [website pilot](apps/web/README.md#private-pilot) with `pnpm web`. Use **Open Cortex** to sign in at http://localhost:3000/account. Keep one account tab open in the same window. Return to the same Canvas tab to resume the preview. Choose **Connect account** and check the email before transferring anything. If the account changes or the tab reloads, disconnect and reconnect.

**Create offline outline** opens the saved result in the website reader. **Continue on Cortex** opens the selection for editing. Review omissions and use Gemini only for approved public or synthetic examples. Unsaved Canvas selections stay in memory. New offline outlines and their copies stay in this browser until deletion or sign-out. Provider-generated website guides and citation excerpts sync through the pilot account and remain available offline. Practice and standalone extension PDF guides remain under **Session guides** until Chrome closes. Live UCR checks remain separate in #16.

Open **Study PDFs** in the popup, select one or more PDFs and choose **Extract content**. For private coursework, stay offline. To try Gemini with public or synthetic material, start the API below, select Gemini and review the extracted pages and instructions. Uncheck pages to stay within 30 pages and 60,000 characters. Accept any omissions and confirm sharing before generating. Only selected text, document and page numbers, settings and instructions leave Chrome. Click a citation in the reader to check its file, page and quote.

For a Gemini guide, use a free-tier [Google AI Studio key](https://aistudio.google.com/apikey) and check the project's billing settings. An API key from a paid project may incur charges. With uv installed, run the following from the repository root.

```sh
uv run --directory apps/api python serve.py
```

The equivalent pnpm command is `pnpm gemini`. Enter the key at the hidden prompt or set GEMINI_API_KEY for the API process. Keep the terminal running. The key stays on the server. Set GEMINI_MODEL to change the default gemini-3.5-flash-lite model. Stop the server with Ctrl+C.

In **Practice course**, leave the three bundled sources selected, enter non-sensitive instructions, extract content, choose **Gemini** and confirm. The Chrome extension submits passage IDs and settings to 127.0.0.1:8000. The API sends only the corresponding fictional passages, settings and instructions to Google. Free-tier inputs and outputs may be reviewed or used for product improvement. The API rejects unknown IDs. Quoted evidence must match the requested passages and the browser checks the extracted text. This does not establish that every interpretation is correct.

For provider-free tests, run `uv run --directory apps/api python -m unittest`. To test the browser and API integration, start `uv run --directory apps/api python fixture_server.py` on port 18743 and run `node apps/extension/tests/generation.mjs` in a second terminal. It uses a simulated Gemini response.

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
