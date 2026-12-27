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
