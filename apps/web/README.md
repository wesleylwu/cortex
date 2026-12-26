# Cortex sample workspace

From the repository root, run `pnpm install` and `pnpm web`, then open
http://localhost:3000. The Next.js app uses fictional guides in memory.
Refreshing resets favorites and preferences. No account, extension, API
server or keys are needed. Guide details show sample excerpts. Creation
is a preview.

Open Settings for themes. Press ⌘ / or Ctrl / for shortcuts. Use ⌘ K or Ctrl K to
search by title, course or excerpt. Type a destination such as Library
and press Enter to go there.

Run `pnpm test:web` with Chrome installed. The packaged Canvas test also needs `pnpm --dir apps/extension exec playwright install chromium --no-shell`. It builds a separate fixture extension in `apps/extension/.output/fixture`. Playwright starts an isolated
local server on port 3181. Run `pnpm --dir apps/web build` for a production
build. The root build command still packages the extension.

## Private pilot

Open /account for sign-in. The sample workspace at / stays independent.
School and term setup use Supabase Auth metadata. Only the verified Auth
ID and the server pilot list grant access.

Apply [the library migration](../../supabase/migrations/202612250001_library.sql)
in the Supabase SQL editor before enabling sync. The server uses its secret
key for library access and account deletion. Browsers cannot call the database
function directly. Each account has a revisioned snapshot and a separate
IndexedDB cache. Deleting the Auth user cascades to the snapshot.

Choose **Open library**. New offline outlines, their copies, evidence and
reading progress stay in this browser until deletion or sign-out. Look for
**This device only**. Course names and organization still sync. Older builds
did not mark offline outlines. The upgrade recognizes unsynced outlines by
their section title claims. It cannot retract previously uploaded copies.
Review existing synced guides and permanently delete unwanted copies from
Trash after saving any material you need separately.

Press Command or Control K to search and enter a destination such as Home.
Command or Control / lists commands. Press [ to toggle the course sidebar
and N to create a guide outside text fields.

Other saved guides, evidence excerpts, progress, course
organization, library theme and explicitly saved templates sync automatically.
**Save template** stores the guide settings without instructions. Original
files and private drafts stay in this browser. Use a private browser profile
because anyone with access to site storage can inspect local data.

For offline restarts use a production build on HTTPS or localhost. Visit
/account online first, stay signed in and reopen the same URL with a valid
session. The reader caches the public app shell separately from account data.
Reconnect to sync changes. Concurrent guide edits appear in **Guide version**
under **Conflict**. Sign-out clears the library cache,
private drafts and pending job recovery data. Finish pending jobs and wait
for sync before signing out.

Trash is recoverable for 30 days. The browser and server remove expired
guides on access. The server retains deleted IDs so stale devices cannot
restore purged content. A disconnected device learns of deletion on sync.

Use a dedicated Supabase project. Enable Google and email magic links,
disable public signups and pre-provision each invited student's confirmed
email in Auth. Use the same email for Google. Configure Google's callback
to the Supabase Auth callback URL. Allow the exact website redirect
http://localhost:3000/account in Supabase (use HTTPS for deployment).
Use the default ConfirmationURL magic link template and open links in
the browser that requested them so PKCE can verify the request.

Set these values in apps/web/.env.local and restart Next.js.

```
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
CORTEX_PILOT_IDS=first-auth-user-uuid,second-auth-user-uuid
```

Keep the secret key server-side. It authorizes permanent Auth user deletion.
Remove a UUID from the server allowlist and restart to revoke workspace
access. A newly created account needs its own invitation even if the email
was previously invited.

## Create a study guide

In the signed-in library, choose **Create study guide**. Select a course
or use Independent study. This browser keeps one draft per account and
course, including notes, settings, file references and exclusions. Use
a private browser profile. Anyone with access to site storage can read
these drafts. Reconnect each PDF after reopening. A different file needs
a new selection. The offline outline requires no generation server.

For local tests, use only synthetic or public material. Set the same
random CORTEX_WEB_SECRET in the Next.js and FastAPI server environments.
Run FastAPI on loopback port 8000 with a free-tier GEMINI_API_KEY set
only in FastAPI. Without a shared secret the website cannot generate
through Gemini. The server checks the pilot session before forwarding
approved requests. The browser cannot determine the key's billing tier.

The web tests require uv and start a simulated provider on port 18743.
They use fictional PDFs and do not require a Gemini key.

## Read a saved guide

Open a guide from the library. Expand **Contents** to jump between sections.
Select a numbered citation to compare its saved excerpt and revision with
the guide. Escape returns focus to the reference. You can inspect excerpts
without reconnecting the original file. A genuine excerpt can contradict
the generated text, so claims remain flagged for review.

The reader saves your place when scrolling stops. Choose
**Understood** or **Needs review** separately for each section. Each guide
version keeps its own progress. Older guides without saved section boundaries
appear as one section.

## Background generation

Run one FastAPI process with one worker. Accepted website jobs continue
after Chrome closes and resume when the API restarts. Reopen the same
account's library in the same browser profile within 24 hours. It keeps
a local copy of the selection for citation checks until it processes the
outcome. Reconnect files if collection stopped before submission.

FastAPI stores jobs in SQLite under ~/.cortex (override with CORTEX_JOB_DIR).
Use private persistent storage. Processing text and intermediate drafts
are removed on success, failure, cancellation or expiry after one hour.
Results expire 24 hours after submission. The running worker sweeps expired
data and drops job identifiers and submission digests after seven days.
Cancellation discards late responses but cannot recall a provider request.

CORTEX_DAILY_JOBS defaults to 10 accepted jobs per account. CORTEX_DAILY_CALLS
defaults to 100 provider attempts across the website and extension combined.
Both reset at midnight UTC. CORTEX_MONTHLY_JOBS defaults to 100 accepted
jobs per account per UTC calendar month. A repeated accepted job ID within
the retry window uses one slot. The monthly count survives job cleanup
and resets on the first day of the next month. At upgrade the initial count
includes only jobs still retained. Use a fresh pilot store or reduce the
first month's cap to account for expired jobs. Set the call cap to zero to disable provider use.
One retry is allowed for provider gateway errors. If the worker crashes mid-call, the job
fails to avoid resending a request with an unknown outcome. Each attempt consumes global capacity,
while each job consumes one account slot. Use a free-tier project with billing
disabled. The call cap limits volume and does not guarantee a dollar amount.

See the [private pilot runbook](../../docs/private-pilot.md) for protected previews, simulated generation and release checks.
