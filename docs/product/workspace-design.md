# Website design direction

Use the sample workspace as the starting point and Simplify.jobs as a reference for spacing and hierarchy. Carry the same controls through sign-in, onboarding, Home, Library, courses, guide creation, reading, settings, dialogs and empty states. Keep fictional sample data separate from personal guides.

## Visual hierarchy

Use white surfaces, subtle gray separation, rounded corners, light shadows and a coral primary action in the light theme. Retain the dark and system themes. Use coordinated pastels for new courses and small illustrations in empty states. Keep the reading area quiet.

Use bold headings and semibold field labels above their controls. Leave a visible gap between labels, inputs and actions. Align control heights. Use filled primary buttons, outlined secondary buttons and distinct destructive actions. Make hover, keyboard focus, disabled and loading states recognizable.

## Library

Keep Favorite and an accessible actions menu visible on guide cards. Put pin, rename, move, duplicate and trash in the menu. Group advanced filters under Filter.

## Interactive guide creation

Show progress and keep Back and Continue easy to reach throughout the [three steps](../adr/0006-guide-creation-steps.md).

1. **Add materials** groups course, title, PDFs, pasted notes and any incoming Canvas selection. Support drag and drop and a prominent Choose PDFs button. Show each file with an icon, name, page count when available, processing status and a remove action.
2. **Customize** groups guide format, depth and preferences.
3. **Review & create** summarizes the selection and generation options. Preserve omission checks and explicit approval before transfer. Name the final action for the selected outcome.

## Motion

Keep most transitions between 150 and 250 ms. Give buttons subtle lift and press feedback, raise cards slightly on hover, slide the sidebar, fade and scale dialogs, and keep page transitions small. Use skeletons while content loads, progress feedback while processing files and a checkmark for completed actions. Respect reduced motion and keep status understandable without animation.
