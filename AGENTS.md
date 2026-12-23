<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
---

# VERDICT — Contributor Guide

This file records the current architecture and rules that must be preserved when changing the application. It is intentionally concise; the repository and tests are the source of truth for implementation details.

## Project architecture

- Framework: Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, and Lucide React.
- Authentication and data: Supabase Auth, PostgreSQL, Row Level Security, and private Supabase Storage.
- Backend: Event-scoped API handlers live under src/app/api/v1/. Server-side guards and domain helpers live under src/server/.
- Client services: src/services/verdictService.ts provides typed access to the application API. Do not reintroduce the old mock/localStorage persistence layer.
- Hosting: Vercel. Production: https://verdict001.vercel.app
- Database changes: SQL migrations live in supabase/migrations/ and are applied in filename order.

## Product and security rules

1. Email/password signup is available to users. Signup alone must never grant judge or organizer privileges; event invitations and authorized membership changes assign event roles.
2. Only a team's leader may edit or submit its project. Other active team members may view it. Leadership transfers according to the established succession rule when the leader leaves.
3. Judges may access only their assigned projects and their own evaluations. They must never see another judge's scores, comments, or drafts.
4. Before the official reveal, organizers may see submissions, assignments, and operational progress, but not individual judge scores, comments, rankings, or other score-derived clues.
5. Judges may save private drafts outside the judging window, but final submissions are permitted only during the configured window or an authorized extension. Submitted evaluations are locked.
6. A submitted evaluation may be corrected only through the authorized, reason-recorded correction workflow. Preserve the original evaluation and its revision history.
7. The rubric version is locked after the first evaluation is submitted. A new rubric version must not rewrite evaluations already linked to an older version.
8. Tie-breaks are explicit, separate, auditable rounds for tied submissions. They must not overwrite the original evaluations. Judges cannot see peer tie-break scores.
9. Results remain private until an authorized organizer explicitly publishes them and the publication requirements, schedule, and any required tie-breaks are satisfied.
10. Organizers may edit event schedules. Record the actor, timestamp, old value, and new value, and notify affected users through the established workflow.
11. Keep team, participant, judge, and submission data event-scoped. Public pages must expose only information intended for publication.

## Engineering rules

- Keep authorization on the server. Never rely on hidden buttons or client-side role checks as the security boundary.
- Validate request bodies with the existing schemas and shared API helpers. Use the established auth guards and domain error handling.
- Never expose Supabase service-role credentials, Resend keys, tokens, or other secrets to the browser or Git.
- Do not invent production capabilities, verified metrics, demo accounts, addresses, or legal links in UI copy.
- Prefer clear, direct interface language over invented workspace names or theatrical labels.
- Preserve accessible labels, keyboard interaction, responsive layouts, and reduced-motion behavior.
- Preserve the landing-page curtain footer and intentional page transitions unless a change is explicitly requested.
- Keep the existing neutral paper/ink/vermilion/brass/green design system. Do not introduce purple or unrelated decorative visual systems.
- Before deleting a file, search for imports, route links, API consumers, migrations, and compatibility requirements. Keep redirect pages where old links may still exist.
- Add a new, sequential migration for schema changes. Do not rewrite migrations that have already been applied to production.

## Repository map

| Path | Responsibility |
| --- | --- |
| src/app/ | Public pages, authenticated role workspaces, and API routes |
| src/components/ | Shared layout, features, and UI components |
| src/context/ | Authenticated session and event context |
| src/lib/ | Schemas, validation, formatting, scheduling, scoring, and shared utilities |
| src/server/ | Server-side authorization, domain logic, storage, and notifications |
| src/services/ | Typed client-facing API service functions |
| supabase/migrations/ | Ordered PostgreSQL schema, policy, and workflow migrations |
| tests/unit/ | Current Vitest unit tests |

## Local verification

Install dependencies with npm ci, then use:

- npm run dev
- npm run lint
- npm run typecheck
- npm test
- npm run build

TypeScript checks unused locals and parameters. The current automated suite contains unit tests; API integration and browser end-to-end coverage are not yet present. Add and run relevant tests when implementing or changing workflows.

## Production workflow

The production app is deployed through Vercel from the master branch of its-akshdeep06/Verdict. Verify lint, typecheck, unit tests, and production build before pushing. Check the resulting Vercel deployment before describing a change as live.