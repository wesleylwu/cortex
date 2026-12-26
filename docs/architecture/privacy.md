# Privacy and access

## Development

Use mock responses by default. Send only public or synthetic materials to unpaid Gemini during testing. Test real UCR access separately without transmitting private course content to the unpaid provider. Keep provider keys server-side. Local authentication bypass is confined to isolated development with fictional data and disabled for distributed builds.

The current extension processes Canvas and uploaded documents locally. Guides, including quoted text, can remain in extension session storage until Chrome closes. Gemini is available for bundled practice passages and separately for reviewed public or synthetic PDF text. Students classify the content themselves. The PDF route receives selected text, document and page numbers, settings and instructions after confirmation. File metadata stays local. Check page text for identifying information. Keep instructions free of personal or private material. The loopback server checks the extension origin and consent but has no hosted account system.

## Planned student access

Keep Canvas authentication inside the student's browser. Never collect Canvas passwords, personal API tokens or session cookies on the server. Respect permissions and stop at inaccessible links. Scope browser access to the chosen host. Keep grades, rosters, unrelated personal information and credentials out of generation requests and logs.

Before first generation, explain the provider, what content leaves the device, retention and user controls. Treat all materials as untrusted data. Do not grant the model browser access. Require an approved processing path for private coursework before enabling it in a pilot.

## Storage and deletion

Keep original files temporary on the backend. Disable optional provider storage where supported and remove temporary uploads after use. Disclose applicable provider retention separately. Allow optional local caching for source viewing. Back up guides, notes, excerpts, safe links and progress to the student's account. Isolate accounts and avoid storing credential-bearing URLs.

Recover deleted guides for 30 days unless permanently deleted earlier. Propagate deletions to synced devices. Handle account removal separately. Before distribution, define and test cleanup deadlines for abandoned jobs, backups and provider copies, and document any limits on immediate erasure.

## Hosted generation

Require Supabase sign-in by Google or email magic link. Apply per-account rate limits, configurable monthly allowances and a global spending ceiling. Developer exemptions never bypass the global ceiling. Keep past guides available when generation is blocked. Use these safeguards solely to control operating costs and prevent abuse. Keep development free wherever possible, with simulated responses for automated tests and no automatic paid upgrades.
