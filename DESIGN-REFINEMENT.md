# BizPilot design refinement

This update refreshes the visual presentation without replacing the existing business workflows or payment implementation.

## Workspace navigation
- Replaced text/symbol navigation with consistent inline SVG line icons.
- Grouped the desktop sidebar into Workspace, Operations, and Insights & Setup sections.
- Added a compact mobile bottom navigation dock for the four most-used destinations and an animated All tools sheet for the remaining modules.
- Added a matching responsive navigation pattern for platform administration.

## Visual system
- Refined the green palette, typography hierarchy, spacing, card borders, shadows, form fields, buttons, and table styling.
- Added restrained page-entry and interaction animations, with reduced-motion support.
- Improved the mobile landing-page menu and replaced decorative feature symbols with consistent SVG icons.
- Kept the existing mobile overflow and payment presentation fixes from the previous package.

## Compatibility
- Existing API routes, business data, Supabase migrations, subscription/payment behavior, and optional payment reference handling are retained.
- No new runtime package or external icon dependency is required.
