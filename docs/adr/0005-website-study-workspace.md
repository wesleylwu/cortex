# Make the website the primary study workspace

Students need to study across devices and create guides from PDFs without installing an extension. Move the dashboard, library, reader and direct PDF uploads to the website, and use one Supabase account with Google or email sign-in across both experiences. Keep Canvas selection and extraction in the extension, where students can generate immediately and open the guide on the website or choose **Continue on Cortex** to customize it first.

## Considered options

[ADR 0001](0001-extension-and-api.md) placed the workspace in an extension tab to deliver a wide reader early. This decision supersedes that placement while retaining the shared React components and FastAPI backend. Moving now introduces a handoff between the extension and website but lets future study features live in one place.

## Rollout

Build the website, accounts, storage and extension integration before adding study tools. Start locally, then deploy a private test with public registration disabled until usage limits and privacy protections are in place. Add a separate public landing page later.

## Website design

Carry the existing soft red and white palette into a spacious layout with a collapsible left sidebar, subtle borders, rounded cards and complementary pastel accents.
