# Cortex sample workspace

From the repository root, run `pnpm install` and `pnpm web`, then open
http://localhost:3000. The Next.js app uses fictional guides in memory.
Refreshing resets favorites and preferences. No account, extension, API
server or keys are needed. Guide details show sample excerpts. Creation
is a preview.

Open Settings for themes. Press ⌘ / or Ctrl / for shortcuts. Use ⌘ K or Ctrl K to
search by title, course or excerpt. Type a destination such as Library
and press Enter to go there.

Run `pnpm test:web` with Chrome installed. Playwright starts an isolated
local server on port 3181. Run `pnpm --dir apps/web build` for a production
build. The root build command still packages the extension.
