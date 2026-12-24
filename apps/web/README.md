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

## Private pilot

Open /account for sign-in. The sample workspace at / stays independent.
Only school, academic term and setup completion are saved in Supabase
Auth user metadata. Treat these as user-editable preferences. They never
grant access. Guide creation and Chrome connection are guidance only.

After sign-in, choose **Open library** to browse personal guides. Each
verified account has a separate IndexedDB database in this browser profile.
Sign-out hides the library and keeps local data. Anyone with access to
the browser profile can inspect its storage. Clearing site data removes
local guides. There is no cloud backup yet.

Trash is recoverable for 30 days. Expired entries are removed when the
library opens and periodically while it stays open. The Playwright library
tests save fictional guides in an isolated profile and restart Chrome.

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
