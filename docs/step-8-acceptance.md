# Step 8 acceptance audit

[Issue #17](https://github.com/wesleylwu/cortex/issues/17) defines the numbered stories. Each row gives a check and its evidence. Run `pnpm test:web` from the repository root. A suite name such as **library** means `apps/web/library.spec.ts`. **Side panel** uses `node apps/extension/tests/sidepanel.mjs` after the extension build. **Jobs** uses `uv run --directory apps/api python -m unittest test_jobs`.

Local verification passed on the Step 8 follow-up branch with 34 Playwright tests, 17 API tests, six packaged extension checks, TypeScript and production builds.
A separate 375 px Chrome run with reduced motion measured a 375 px document width both before and after collapsing the signed-in sidebar. Control K focused Search library. The local account page recorded first contentful paint at 244 ms in that single run.

The local checks use fictional material and simulated services. Two independent Chrome profiles stand in for devices. They cannot verify hosted permissions, actual email delivery, physical devices or spoken announcements. Keep [#27](https://github.com/wesleylwu/cortex/issues/27) open through the [private pilot](private-pilot.md).

| Story | Acceptance check | Local evidence |
| --- | --- | --- |
| 1 | Open the website and create from pasted notes without an extension | home, create |
| 2 | Sign in with Google or a magic link and reopen work in another profile | auth, sync |
| 3 | Skip setup or save a school and term across reloads | auth |
| 4 | Find PDF and Chrome onboarding instructions and start either workflow | auth, create, canvas. The extension install itself is manual |
| 5 | Reopen a guide and find it first on personal Home after restart | library |
| 6 | Check course, title, source count, last opened and progress on a personal card | library |
| 7 | Switch Recent, In progress and Favorites and check membership | library |
| 8 | Search by title, course and guide text | library, home |
| 9 | Combine course, term and date filters and change view and sort order | library |
| 10 | Match Canvas imports by origin, course and term separately from manual courses | library |
| 11 | Rename, recolor, change term and archive a course without losing its guides | library |
| 12 | Favorite and pin a copy independently of its original | library |
| 13 | Duplicate, rename and move work and recover it after restart | library |
| 14 | Restore trash, expire at 30 days and prevent resurrection on reconnect | library, sync |
| 15 | Combine same-named PDFs with pasted notes | create |
| 16 | Select a nested resource in the side panel and retain its selection | Side panel, canvas |
| 17 | Prepare before sign-in, then reject wrong destinations, expired sessions and account changes | canvas |
| 18 | Create a quick outline from Canvas and inspect it in the website reader | canvas |
| 19 | Continue on Cortex, review warnings and edit the selection before generation | canvas. Check exact template and instruction carryover during the pilot |
| 20 | Restore course drafts across restart, reconnect files and check instructions stay private | create, sync |
| 21 | Exclude pages, reject unreadable content and require acknowledgment of omissions | create, canvas |
| 22 | Change settings and instructions, save a preset and inspect the usage estimate | create, sync |
| 23 | Review outgoing data, recipient and retention. Invalidate consent on edits | create, canvas |
| 24 | Force a successful theme upload with an offline outline and duplicate present. Inspect outgoing bodies and reopen the copy after reload | sync. Older synced copies require separate review |
| 25 | Close Chrome after acceptance and reopen one saved result | create, Jobs |
| 26 | Recover checkpoints, reject a late result after cancellation and retry a failed request | Jobs, create. Confirm spoken status transitions during the pilot |
| 27 | Jump from Contents and dismiss citation evidence with Escape | library. Check wide layout and panel sizing on target devices |
| 28 | Inspect location, revision and excerpt offline and distinguish duplicate filenames | library, create |
| 29 | Restore reading position and preserve separate section assessments | library |
| 30 | Restart Chrome offline and reopen saved evidence | library |
| 31 | Propagate theme, templates, guide changes and progress between profiles | sync |
| 32 | Preserve both versions of conflicting offline edits | sync |
| 33 | Sign out, change students and reject cross-account reads, writes and handoffs | auth, sync, canvas |
| 34 | Test focus, commands, Escape and typing N and [ in search | library, home |
| 35 | Check phone layouts, themes, reduced motion and keyboard evidence access | home, library. Repeat on physical devices |
| 36 | Exhaust the monthly allowance, block submission and reopen a saved guide | create, Jobs |

## Release record

Record hosted results separately with the build SHA, date, device, browser,
assistive technology, tester role, outcome and blocker owner. Never include
student content or credentials. Keep live UCR work under [#16](https://github.com/wesleylwu/cortex/issues/16).
