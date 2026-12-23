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

# VERDICT — AI Agent & Repository Architecture Guide

> [!IMPORTANT]
> **MANDATORY RULE FOR EVERY AI AGENT & CONTRIBUTOR**
>
> **Every single time you create, edit, move, rename, or delete ANY file in this repository — no matter how small the change — you MUST update this `AGENTS.md` file in the SAME turn before finishing.**
>
> Required checklist after every edit:
> 1. Add any new folder or file with its exact path and a clear one-line description.
> 2. Update descriptions for any modified file whose responsibility, UI, exports, or behavior changed.
> 3. Remove entries for deleted or renamed files.
> 4. Add a concise entry to the **Changelog / Recent Edits** table at the bottom with the date and summary.
> 5. Preserve both `<!-- BEGIN:nextjs-agent-rules -->` and `<!-- BEGIN:nextjs-agent-upgrade -->` blocks untouched at the top of this file.
> 6. Never violate the core product & visual rules listed below (especially **zero purple** and **mandatory landing-page footer curtain**).

---

## Core Product & Design Invariants (Do Not Break)

1. **Product Name**: **VERDICT** — *Transparent Judging. Secure Results.*
2. **Exactly Three Authenticated Roles**:
   - **Participant** — *Mission Scrolls*
   - **Judge** — *Review Chamber*
   - **Organizer / Admin** — *Command Hall*
   - No separate mentor or visitor accounts/portals/dashboards. Public pages require no login.
3. **Zero Purple Rule**: Never introduce purple, violet, indigo, fuchsia, lavender, lilac, or magenta anywhere in styles, components, icons, or tokens. Approved palette:
   - Paper `#F5F1E8`, Paper Soft `#FAF7F2`, Ivory `#FFFDF9`, Bone `#ECE6D9`, Stone `#D8D0C1`
   - Carbon Ink `#141210`, Chamber Obsidian `#12100E`, Umber `#534B42`, Ash `#756C61`
   - Signal Vermilion `#B53224`, Burnished Brass `#9C6D24` / `#C6923A`, Forest Pine `#1B5A42`, Deep Verdigris `#1E4E5E`
4. **Landing-Page Footer Curtain**: Mandatory by default via `FooterCurtain` (`relative z-10` opaque paper over `md:sticky md:bottom-0 z-0` obsidian footer). Must stay keyboard-accessible, screen-reader safe, and reduced-motion friendly.
5. **Landing Page Content Rule**: Do NOT show raw judge scoring walkthrough cards or individual score breakdowns (`Judge A 9/10`, `Judge B 9/10`, `Judge C 4/10`) on the public landing page. Use the interactive Chamber Architecture & Lifecycle explorer instead.
6. **Neutral Evaluation Insights (Authorized Workspaces)**: Inside `/judge/insights` and `/organizer/insights`, score differences are legitimate opinions — never auto-flag judges as wrong/biased/outliers, never alter scores, never force consensus, and never let AI pick winners.
7. **Frontend-Only Boundary**: All persistence runs through `src/services/verdictService.ts` backed by `localStorage` (`verdict_platform_state_v1`). Presentational components must never read/write `localStorage` directly.
8. **Smooth Motion & Curves**: Use refined architectural curves (`rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-full` pills) and purposeful hover/scroll transitions respecting `prefers-reduced-motion`.

---

## Complete Folder & File Inventory

### Root Configuration & Documentation

| Path | Responsibility |
| --- | --- |
| `AGENTS.md` | This mandatory architecture map, ruleset, and edit log. **Must be updated on every edit.** |
| `IMPLEMENTATION_STATUS.md` | Living full-stack implementation audit: current feature matrix, security decisions, verification state, blockers, and handoff actions. |
| `README.md` | GitHub-ready project overview, setup guide, route inventory, demo credentials, and architecture summary. |
| `.gitignore` | Ignores `node_modules/`, `.next/`, `out/`, `.env*` (except `.env.example`), logs, TS build cache, and OS files. |
| `.env.example` | Placeholder environment variable template for future Supabase backend integration. |
| `package.json` | Project metadata, scripts (`dev`, `build`, `start`, `typecheck`, `lint`), and dependencies (Next.js 16, React 19, Tailwind v4, Framer Motion, Lucide Icons). |
| `package-lock.json` | Locked npm dependency tree. |
| `next.config.ts` | Next.js configuration (`images.unoptimized: true`). |
| `postcss.config.mjs` | PostCSS setup enabling `@tailwindcss/postcss`. |
| `tsconfig.json` | TypeScript strict configuration with `@/*` path alias mapped to `./src/*`. |
| `next-env.d.ts` | Auto-generated Next.js TypeScript ambient types. |
| `tests/unit/scoring-and-schedule.test.ts` | Unit coverage for weighted scoring, no-automatic-tie-break ranking, publication gates, reopened submissions, and per-assignment judging extensions. |

---

### `src/app/` — Next.js App Router (27 Route Templates + Layout, Styles & 404)

#### Global & Public Pages (4 Routes)

| Path | Route ID | Responsibility |
| --- | --- | --- |
| `src/app/layout.tsx` | — | Root HTML shell loading `Fraunces`, `Plus Jakarta Sans`, and `JetBrains Mono` Google Fonts and wrapping the app in `<Providers>`. |
| `src/app/globals.css` | — | Tailwind v4 `@theme` design tokens (zero purple), architectural grid & paper grain utilities, custom scrollbars, hover utilities (`.editorial-link`, `.lift-card`, `.lift-card-subtle`, `.btn-sheen`), marquee & seal-pulse keyframes, and `prefers-reduced-motion` safeguards. |
| `src/app/not-found.tsx` | 404 | Designed unlisted-docket 404 recovery page inside `PublicShell`. |
| `src/app/page.tsx` | P01 `/` | Public editorial landing page with interactive 4-stage Chamber Flow hero console (no raw judge scoring), parallax docket drift, animated metric counters, hover-pausable marquee, high-contrast Chamber thesis band, featured events, interactive Chamber Architecture explorer, 4-act lifecycle grid, 3-workspace triptych, final CTA, and mandatory curtain-reveal footer. |
| `src/app/events/page.tsx` | P02 `/events` | Filterable & searchable public event directory with curved lift cards and empty state. |
| `src/app/events/[eventSlug]/page.tsx` | P03 | Event details page: hero, overview, tracks, anchor schedule, prizes, rules/FAQ accordion, desktop sticky registration panel, and mobile top/bottom registration actions. |
| `src/app/events/[eventSlug]/results/page.tsx` | P04 | Public Hall of Champions leaderboard with track filter and safe external links; displays neutral unpublished lock state until organizer approval. |

#### Authentication Pages (4 Routes)

| Path | Route ID | Responsibility |
| --- | --- | --- |
| `src/app/login/page.tsx` | A01 `/login` | Focused real-auth login panel with email validation, show/hide password, awaited loading/error states, and role-aware event-workspace redirect. |
| `src/app/register/page.tsx` | A02 `/register` | Participant-only self-registration (no elevated role dropdown), password strength validation, and terms acceptance. |
| `src/app/forgot-password/page.tsx` | A03 | Account recovery request form with privacy-safe success message that does not reveal account existence. |
| `src/app/reset-password/page.tsx` | A04 | New password confirmation form with token verification and expired/missing link recovery screen. |

#### Participant Workspace — Mission Scrolls (5 Routes)

| Path | Route ID | Responsibility |
| --- | --- | --- |
| `src/app/participant/dashboard/page.tsx` | PA01 | Progress-led participant dashboard with greeting, live deadline countdown, 4 clickable summary cards (My Team, My Submission, Submission Status, Next Action), checklist, pinned announcements, and compact schedule. |
| `src/app/participant/team/page.tsx` | PA02 | Team management: create/join-by-code empty states, roster, size indicator, team-full guard, invite code copy/regenerate, and leader ownership notice. |
| `src/app/participant/submission/page.tsx` | PA03 | Five-step submission wizard (Basics, Problem/Solution, Innovation, Technical, Materials) with persistent stepper, draft saving, step validation, file upload, and disclosures. |
| `src/app/participant/submission/preview/page.tsx` | PA04 | Exact judge-facing submission preview with safe link cards, attached file list, validation check, and final lock confirmation dialog. |
| `src/app/participant/submission/status/page.tsx` | PA05 | Official submission receipt displaying docket ID, team, timestamp, locked/draft/reopened state (with organizer reason & new deadline), and next milestone. |

#### Judge Workspace — Review Chamber (4 Routes)

| Path | Route ID | Responsibility |
| --- | --- | --- |
| `src/app/judge/dashboard/page.tsx` | J01 | Judge dashboard with assigned/completed/pending stats, judging deadline countdown, Next to Review queue, recently submitted receipts, and reveal status card. |
| `src/app/judge/projects/page.tsx` | J02 | API-backed searchable, status-filtered roster of dossiers strictly assigned to the signed-in judge. |
| `src/app/judge/projects/[submissionId]/page.tsx` | J03 | API-backed independent review desk with own draft/final evaluation actions, judging-window gate, server-enforced assigned-dossier access, and conflict declaration. |
| `src/app/judge/insights/page.tsx` | J04 | API-backed private evaluation-receipt view showing only the signed-in judge’s scores and feedback; peer evaluations are never rendered. |

#### Organizer Workspace — Command Hall (10 Routes)

| Path | Route ID | Responsibility |
| --- | --- | --- |
| `src/app/organizer/dashboard/page.tsx` | O01 | Operational control room with stage switcher, announcement modal, quick actions, 6 KPI stats, attention tasks, submission/judging progress bars, judge workload, and audit trail. |
| `src/app/organizer/event/page.tsx` | O02 | Single-route 7-tab event configuration (General, Schedule, Tracks, Team Rules, Submission Settings, Judging Settings, Publication) with unsaved-changes warnings. |
| `src/app/organizer/teams/page.tsx` | O03 | Searchable, track-filtered teams table with member roster slide-over drawer. |
| `src/app/organizer/submissions/page.tsx` | O04 | Searchable, filterable submissions table with dossier preview drawer, controlled reopen-with-reason workflow, and administrative correction log. |
| `src/app/organizer/judges/page.tsx` | O05 | Judge roster with workload stats, declared conflict indicators, profile drawer, and invite-judge modal. |
| `src/app/organizer/assignments/page.tsx` | O06 | Manual project-to-judge assignment console preventing duplicates and blocking judges with declared conflicts. |
| `src/app/organizer/rubric/page.tsx` | O07 | Editable weighted rubric builder with add/edit/remove/reorder, persistent 100% weight validator, live judge form preview, and post-judging lock with controlled exception modal. |
| `src/app/organizer/judging/page.tsx` | O08 | Completion tracking table (required vs. received vs. pending evaluations) with per-project judge status drawer. |
| `src/app/organizer/insights/page.tsx` | O09 | Event-wide neutral Evaluation Insights with track/project/criterion filters, private organizer discussion notes, and recorded revision authorization. |
| `src/app/organizer/results/page.tsx` | O10 | Weighted score leaderboard, exact tie detection, panel tie-break decision recording, award labeling, public preview modal, readiness checklist, and publish confirmation flow. |

---

### `src/components/` — Reusable Layouts, Feature Modules & UI Primitives

| Path | Responsibility |
| --- | --- |
| `src/components/Providers.tsx` | Root client wrapper providing Framer Motion `<MotionConfig reducedMotion="user">`, `<VerdictProvider>`, and `<ToastProvider>`. |

#### `src/components/features/`

| Path | Responsibility |
| --- | --- |
| `src/components/features/LandingInsightsShowcase.tsx` | Interactive 4-chapter "Chamber Architecture" explorer on the landing page (Structured Dossiers, Blind Isolation, Neutral Insights, Verified Release) with sliding tab underline and `AnimatePresence` transitions. Does **not** display raw judge scoring. |
| `src/components/features/EvaluationInsightsView.tsx` | Reusable neutral score-comparison component for J04 & O09 displaying criterion distributions, unweighted averages, individual written feedback (never flagged as wrong/biased), optional organizer discussion notes, and revision authorization. |

#### `src/components/layout/`

| Path | Responsibility |
| --- | --- |
| `src/components/layout/PublicShell.tsx` | Public header (animated `.editorial-link` nav, responsive drawer), obsidian chamber footer with monumental `VERDICT.` wordmark, `ScrollProgressBar`, and optional `FooterCurtain` wrapper. |
| `src/components/layout/WorkspaceShell.tsx` | Shared authenticated shell for Mission Scrolls, Review Chamber, and Command Hall: role-accented sidebar, mobile drawer, top event selector, notifications popover, profile & demo role switcher, and access-denied fallback. |
| `src/components/layout/AuthShell.tsx` | Split-column authentication layout pairing an obsidian chamber statement panel with a focused form column. |

#### `src/components/ui/`

| Path | Responsibility |
| --- | --- |
| `src/components/ui/BrandMark.tsx` | Rounded architectural balance-scale (weighing scales) SVG logo (`BrandLogoMark`) with vermilion fulcrum & gentle beam-tilt hover animation, plus `BrandMark` wordmark lockup. |
| `src/components/ui/Primitives.tsx` | Core controls & displays: `Button`, `ButtonLink`, `IconButton` (with sheen & lift hover), `Input`, `Textarea`, `Select`, `Card`, `StatCard` (animated top accent bar), `SectionHeader`, `StatusBadge` (pill with live pulse for active states), `ProgressBar`, `Countdown`, and `LinkField`. |
| `src/components/ui/Motion.tsx` | Motion primitives: `PageTransition`, `ScrollReveal` (directional), `ScrollProgressBar`, `ParallaxDocket`, `StaggerGroup`, `StaggerItem`, `AnimatedMetric` (count-up on view), and mandatory `FooterCurtain`. |
| `src/components/ui/Overlays.tsx` | Accessible keyboard-dismissible `Modal`, `ConfirmDialog` (including a semantic destructive-action alias), and slide-over `Drawer` with smooth curved corners. |
| `src/components/ui/DataDisplay.tsx` | `SearchInput`, `FilterBar`, `DataTable` (vermilion hover accent bar on clickable rows), `EmptyState`, `ErrorState`, `AccessDenied`, `NoEventSelected`, and `Skeleton`. |
| `src/components/ui/FileControls.tsx` | Drag-and-drop `FileUploader` (client extension & size validation, local metadata only) and `FilePreview`. |
| `src/components/ui/Toast.tsx` | `ToastProvider` and `useToast()` hook rendering animated, auto-dismissing status notifications. |

---

### `src/context/`, `src/services/`, `src/lib/`, `src/mocks/`, `src/types/`

| Path | Responsibility |
| --- | --- |
| `src/context/VerdictContext.tsx` | Central React Context & `useVerdict()` hook exposing reactive state and all actions for auth, demo switching, notifications, teams, submissions, evaluations, conflicts, event setup, judge assignments, rubric, insights notes, tie decisions, awards, and publishing. |
| `src/services/verdictService.ts` | Typed frontend-only service boundary for `localStorage` persistence (`verdict_platform_state_v1`) and selectors (`getEvent`, `getEventBySlug`, `getMyTeam`, `getTeamSubmission`, `getAssignedProjects`, `getEventRubric`, `getVisibleEvaluationsForInsights`, `getOrganizerResultsData`). Designed for clean swap to Supabase. |
| `src/lib/scoring.ts` | Exact VERDICT weighted score engine (`sum of (criterion average / maxScore * weight)`), neutral spread descriptors, 100% weight validator, full-precision tie-aware ranking, and score formatters. |
| `src/lib/validators.ts` | Email, HTTP(S) URL, password strength, per-step submission wizard, and full submission validators. |
| `src/lib/formatters.ts` | Date/time with timezone, relative time, file size, countdown parts, safe external href guard, invite code generator, and `cn()` class utility. |
| `src/lib/routes.ts` | Complete 27-route contract registry (`ROUTE_CONTRACTS`) plus role-home and workspace-name helpers. |
| `src/mocks/seed.ts` | Rich initial mock dataset (`INITIAL_VERDICT_STATE`): 3 events (`Civic Ledger 2026`, published `Meridian Systems 2026`, open `Foundry Open 2027`), 6 users, 9 teams, 8 submissions (including draft `Floodgate Dispatch`, canonical `PulseGrid`, tied `Harborline Transit` & `Clearwater Audit` at `82.5`, pending `VaultMark`, unassigned `AtlasRoute`), 4 judges (including 1 declared conflict), rubric criteria, evaluations, insight notes, awards, announcements, audit logs, and notifications. |
| `src/types/verdict.ts` | Shared TypeScript contracts for every domain entity (`UserRole`, `EventStage`, `VerdictEvent`, `Team`, `Submission`, `JudgeProfile`, `JudgeAssignment`, `RubricCriterion`, `Evaluation`, `PublishedResult`, `AuditLogEntry`, `VerdictState`, etc.). |

---

## Changelog / Recent Edits

| Date | Summary of Changes |
| --- | --- |
| 2026-12-23 | Initialized full 27-route VERDICT frontend (Next.js 16 + React 19 + TS + Tailwind v4 + Framer Motion) with zero-purple warm architectural design system, mock service layer, weighted scoring engine, and mandatory curtain footer. |
| 2026-12-23 | Added smooth curved radii (`rounded-lg`/`rounded-xl`/`rounded-2xl`/`rounded-full`) across all components and pages, hover/micro-interaction utilities (`.editorial-link`, `.lift-card`, `.lift-card-subtle`, `.btn-sheen`, marquee, seal pulse), scroll progress bar, parallax hero docket, staggered grid reveals, and animated metric counters. |
| 2026-12-23 | Removed raw judge scoring previews from the landing page hero and `#transparency` section; replaced with interactive 4-stage Chamber Flow hero console and 4-chapter Chamber Architecture explorer in `LandingInsightsShowcase.tsx`. |
| 2026-12-23 | Added full folder/file inventory and mandatory update rule to `AGENTS.md`, plus GitHub-ready `.gitignore`, `.env.example`, and `README.md`. |
| 2026-12-23 | Replaced the VERDICT V-monogram logo in `src/components/ui/BrandMark.tsx` with a geometric balance-scale (weighing scales) icon featuring a vermilion fulcrum and subtle beam-tilt hover animation. |
| 2026-12-23 | Added `IMPLEMENTATION_STATUS.md` to record the interrupted full-stack implementation baseline, security posture, unverified external dependencies, verification failures, and continuation work. |
| 2026-12-23 | Corrected Supabase event reveal field typings, changed login and registration to await the real auth API, removed login mock-role entry, and added passing core scoring/schedule rule coverage; recorded current typecheck/lint/build blockers in `IMPLEMENTATION_STATUS.md`. |
| 2026-12-23 | Began legacy frontend migration with API-backed judge assignment, dossier review, conflict declaration, and own-receipt screens; removed the stale client path that could render judge peer evaluations. |
