# Website design direction

Use the sample workspace as the starting point and Simplify.jobs as a reference for spacing and hierarchy. Carry the same controls through sign-in, onboarding, Home, Library, courses, guide creation, reading, settings, dialogs and empty states. Keep fictional sample data separate from personal guides.

## Visual hierarchy

Use white surfaces, subtle gray separation, rounded corners, light shadows and a coral primary action in the light theme. Retain the dark and system themes. Use coordinated pastels for new courses and small illustrations in empty states. Keep the reading area quiet.

Use bold headings and semibold field labels above their controls. Leave a visible gap between labels, inputs and actions. Align control heights. Use filled primary buttons, outlined secondary buttons and distinct destructive actions. Make hover, keyboard focus, disabled and loading states recognizable.

## Sign-in and Home

After lightweight onboarding for new students, open Home directly on sign-in. Returning students skip the account landing page. Move account management into Settings.

Show a personalized greeting, up to three Continue studying cards with reading progress and a compact guide list with Recent, In progress and Favorites tabs. Keep search and the profile menu in the toolbar. The collapsible sidebar includes Create study guide, Home, Library, Courses, Favorites, course shortcuts, Trash, Settings and profile access.

When the library is empty, show an illustration, “Let’s create your first study guide,” and a Create study guide button. Mention PDFs, pasted notes and Canvas. Give empty Courses a relevant first action.

## Library and Courses

Give Courses its own page. Each pastel card shows course name, academic term, guide count and recent activity. Open the course’s guides on selection. Put Edit and Archive in its actions menu and keep quick links in the sidebar.

Keep Favorite and an accessible actions menu visible on guide cards. Put pin, rename, move, duplicate and trash in the menu. Group advanced filters under Filter.

## Interactive guide creation

Hide the main sidebar and center the form in a column about 760 px wide. Show Back to workspace, accurate draft status and a step indicator. Keep Back and Continue within reach at the bottom throughout the [three steps](../adr/0006-guide-creation-steps.md).

1. **Add materials** groups course, title, PDFs, pasted notes and any incoming Canvas selection. Support drag and drop and a prominent Choose PDFs button. Show each file with an icon, name, page count when available, processing status and a remove action.
2. **Customize** groups guide format, depth and preferences. Use selectable cards with Lucide icons for major choices, segmented controls for short sets and dropdowns for longer lists. Put infrequent options under Advanced settings.
3. **Review & create** summarizes the selection and generation options. Preserve omission checks and explicit approval before transfer. Name the final action for the selected outcome.

## Reading

Center the reading column with generous paragraph spacing, prominent headings and a subtle reading progress indicator. Put collapsible contents on the left. Citation badges open a sliding evidence panel on the right without losing the reading position. Offer focus mode for uninterrupted reading.

## Settings and feedback

Open Settings as a categorized dialog. Account contains name, email, school and academic term. Appearance offers light, dark and system themes. Study preferences contains defaults and presets. Data & privacy covers storage, sync and account deletion. Keep Sign out in the profile menu.

Use brief success notifications, Undo for moves to Trash, inline field errors, unobtrusive sync indicators and styled confirmation dialogs for destructive actions. Replace browser prompts with labeled controls.

## Phones

Use a slide-out navigation drawer, full-width cards, stacked fields, touch-friendly controls and bottom sheets for secondary actions. Keep the reader focused on the text with contents and evidence available on demand.

## Motion

Keep most transitions between 150 and 250 ms. Give buttons subtle lift and press feedback, raise cards slightly on hover, slide the sidebar, fade and scale dialogs, and keep page transitions small. Use skeletons while content loads, progress feedback while processing files and a checkmark for completed actions. Respect reduced motion and keep status understandable without animation.

## Navigation and search

| Destination | Path |
| --- | --- |
| Sample workspace | `/` |
| Sign-in | `/account` |
| Home | `/home` |
| Library | `/library` |
| Courses | `/courses` |
| Course | `/courses/[id]` |
| Guide creation | `/create` |
| Reader | `/guides/[id]` |

Support Back, Forward, reloads and bookmarks as described in the [navigation decision](../adr/0007-workspace-navigation.md). Offer a preferred name during onboarding and in Account settings. Use it for greetings and initials. Fall back to “Welcome back” without a name.

Open a command palette from global search or ⌘/Ctrl K. Include recent guides, matching courses and guides, highlighted matches, quick actions and keyboard navigation. Keep local Library search and filters available separately.

## Visual system

Use Geist throughout. Set page titles at 32 px bold, section headings at 22 px semibold, card titles at 17 px semibold and field labels at 14 px semibold. Use regular weight for 15 px body text, 13 px supporting text and 17 px reader content.

Use an 8 px spacing scale. Leave 8 px between labels and fields, 24 px between form groups and 32–40 px between major sections. Give inputs and primary buttons at least 44 px of height. Use 10–12 px button radii and 16 px card radii.

| Light theme role | Starting color |
| --- | --- |
| Primary and hover | `#E85D5D` and `#CF4646` |
| Selected navigation | `#FFF0F0` |
| Background and secondary surface | `#FFFFFF` and `#F8F9FB` |
| Main and secondary text | `#202124` and `#667085` |
| Borders | `#E8EAED` |

Adjust foregrounds and fills for accessible contrast. Reserve stronger reds for important actions. Give dark mode charcoal surfaces, softer borders, muted pastel accents and independently checked contrast. Remember the theme preference.

Use Lucide outline icons and custom pastel illustrations for onboarding, empty states and successful creation. Avoid decorative emoji. Build shared buttons, fields, selects, dialogs, cards, menus, tabs, tooltips, notifications, skeletons and empty states with the existing Tailwind, Radix and shadcn-style components.

## Drafts and background work

Offer Resume draft on return. Show “Saved locally” only after a successful save. Identify each PDF requiring reconnection. Warn before losing unsaved Canvas edits. Never silently discard drafts or bypass review and consent.

Let students use the workspace during generation. Show compact progress and meaningful stages when percentages are unavailable. Open the completed guide automatically only while the student is still on its waiting screen. Elsewhere, preserve their current screen and announce completion with the title, Open guide and Dismiss.

Use skeletons for initial loading, inline progress during file processing and clear retry actions on failure. Never invent progress percentages.

## Entry and course selection

Visitors can preview the three creation steps with fictional materials. Use the same components, layouts and motion as the signed-in experience. Keep real uploads disabled and mark actions that require sign-in.

Welcome new students with a skippable setup for preferred name, school and academic term. Offer Create study guide, Connect Canvas and Explore dashboard. Introduce features in context. Honor a pending Canvas handoff or bookmarked destination after authentication.

When creating a guide from a course, preselect that course. Otherwise default to Independent study. Offer inline course creation without losing work. Preserve the fixed course and selection from a Canvas import.

## Preferences and processing

Save preferred guide format, depth, organization and included sections. Allow per-guide overrides and a reset to defaults. Keep processing consent out of saved preferences. Require fresh approval for each AI submission and repeat review after material changes.

Show remaining usage in Settings and final review. At a limit, show the reset time and offer an offline outline. Keep the dashboard free of usage counters.

## Focus and offline reading

Focus mode hides navigation and gives the guide more space while retaining a comfortable line length and citation access. Escape dismisses the active overlay first, then exits focus mode. Restore the reading position on return and let the student choose when to reenter focus mode.

After online setup, support offline Home, Library, Courses, previously saved guides and local outline creation. Show when sync is paused and explain why online generation is unavailable. Keep the service worker cache restricted to public shells and static assets. Exclude private API responses, authentication callbacks and personalized server responses.

## Delivery and verification

Apply shared components to the sample workspace alongside each relevant website phase. Preserve the Canvas handoff throughout. Refresh the extension separately after the website, adapting the same typography, colors, controls and interactions to its smaller surfaces.

For each phase, record the following checks on the affected screens.

- Review desktop and mobile layouts, or the relevant extension surfaces, in light and dark themes.
- Verify keyboard operation, visible focus, contrast and reduced motion.
- Check spacing, typography and control styling. Replace unfinished native controls and placeholder interfaces.
- Exercise applicable loading, empty, error and success states.
- Verify existing workflows, run automated tests and type checks, and report the results.
