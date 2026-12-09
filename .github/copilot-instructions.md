# Project instructions

## Stack and structure

- Use Next.js App Router, TypeScript strict mode, and Tailwind CSS.
- Keep code organized under `/types`, `/config`, `/lib/sources`, `/lib/filters`, `/data`, `/components`, and `/app`.

## Data and sources

- Never use mock, sample, or hardcoded fixtures, scores, or lineups. If a source fails, show an unavailable state; never invent data.
- Map gender, level, and format to `unknown` unless the mapping is certain (for example, WPL is women).
- Follow this data flow: source adapter -> normalized unified Event -> server cache -> API routes -> UI. The browser must never call providers directly.
- Each source must have its own adapter implementing the shared interface. Swapping a source should touch only that adapter and the source registry.
- Keep keys only in `.env.local`, which must remain git-ignored. Commit `.env.example` with a sign-up comment for every key.
- Store times in UTC, display them in the user's local timezone, and group events by local date.
- Use official broadcaster links only; do not link unofficial streams.
- Track source licensing, terms, attribution, and commercial-use status. Mark undocumented ESPN endpoints as `unclear` and note that they are unofficial and must be replaced before commercial launch.

## UI

- Keep the UI simple and calm: flat cards with 12-16px radii, one accent colour, an 8px spacing scale, and one typeface (Inter or Geist).
- Do not use glow, card gradients, monospace labels, or developer jargon.
- Design light and dark themes separately, meet WCAG AA contrast, and respect `prefers-reduced-motion`.
- Every list needs loading skeleton, empty, and error states.

## Phase workflow

- After each requested phase, run `npm run build` and `npm run lint`, fix all errors, summarize what changed and what was verified, then stop and wait for the user to type `continue`.
- Never start the next phase without that confirmation.
- If the build cannot be fixed in three attempts, stop and report the exact error.
