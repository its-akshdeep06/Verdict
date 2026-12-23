# VERDICT implementation status

Last audited: 2026-12-23

## Current implementation

| Area | Status | Evidence / notes |
| --- | --- | --- |
| Supabase foundation | Implemented, unverified remotely | SSR browser/server/proxy clients, typed API client, seven version-controlled migrations, and local Supabase config are present. |
| Authentication | Implemented, unverified remotely | Signup, login, logout, recovery, reset, session refresh, and verified-email guards have route handlers. |
| Event authorization | Implemented, unverified remotely | Event memberships, invitation acceptance, server guards, and RLS policies are present. |
| Teams and submissions | Implemented, unverified remotely | Atomic team creation/join/leave succession, leader-only drafts/finalisation, private storage URL flow, receipts, and reopening RPCs are present. |
| Judging and rubrics | Implemented, unverified remotely | Assignment, conflict, draft/final evaluation, immutable rubric versions, revision authorization, blind-review rules, and schedule checks are present. |
| Results and tie breaks | Implemented, unverified remotely | Separate tie-break tables/routes, result snapshots, exceptions, publication and correction RPCs are present. |
| Notifications and audit trail | Implemented, unverified remotely | Persistent notification table/routes and append-only audit trigger/RPC writes are present. Transactional non-auth email is optional and depends on Resend configuration. |
| Existing frontend integration | In progress | Public website/results, participant dashboard/team/submission/preview/receipt, organizer dashboard/setup/judges/assignments/submissions/teams, and event invitation acceptance are API-backed. Organizer rubric/results/insights and judge evaluation workspaces still need migration. |
| Automated tests | Partial | Two Vitest unit files pass 8 tests covering scoring, ties, publication gates, schedule extensions, and submission API mapping. API/RLS and Playwright coverage remain outstanding. |

## Security decisions

- The browser uses only the Supabase publishable key. Sensitive authorization is enforced by authenticated server clients and RLS, with atomic PostgreSQL RPCs for state transitions.
- Judges receive only their assigned dossier and own evaluation; organizer score/comment access is gated on reveal; public results read from published immutable snapshots only.
- Submission storage is private. File metadata is persisted only after an authenticated upload flow and downloads use signed URLs.
- No remote migration, database mutation, Vercel production promotion, or production environment change has been attempted during this run.

## Audit findings and active work

- A prior interrupted run left substantial uncommitted backend work. It is being preserved.
- Full TypeScript validation still fails in remaining legacy organizer management and judge pages. Targeted typecheck filters for migrated public and participant pages and organizer dashboard reported no diagnostics.
- Full-repository lint still has existing violations in unrelated legacy components/pages. Targeted ESLint passes for each migrated slice.
- The full build remains blocked until the remaining organizer management and judge pages are migrated off removed mock selectors and event fields.
- The unit suite passes: 2 test files, 8 tests covering scoring, tie handling, publication gates, schedule extensions, and submission API mapping. Vitest emits a non-failing future config-loader warning.
- The Supabase and Vercel connectors are available in this environment, but no authenticated CLI is installed. Remote project/database access and deployment remain unverified.

## Remaining validation and manual actions

1. Apply the migrations to a non-production Supabase project (or local Docker Supabase) and run `supabase/tests/rls_verification.sql` with real authenticated test users.
2. Configure the Supabase Auth redirect URLs and email templates; set `RESEND_API_KEY` and `EMAIL_FROM` only if transactional invitation/notification email is desired.
3. Add and run unit/API/RLS/Playwright tests after frontend compilation is restored.
4. Create and verify a Vercel Preview deployment only after local checks pass. Production has not been promoted.

## Work completed this run

- Audited the current worktree, installed capabilities, Next.js 16 route/proxy guidance, migrations, API surface, and baseline checks.
- Created this continuity/status record and corrected the Supabase event `reveal_at`/`reveal_by` type mismatch.
- Converted login and participant registration to await actual authentication API responses, removed the login page's mock demo entry, and preserve email-verification flow handling.
- Added and passed five focused unit tests for critical business rules.
- Ran typecheck, lint, test, build, and whitespace validation. Only the unit tests pass; compile/lint/build failures are recorded above.


## Public event discovery recovery (2026-12-23)

- Extended the public event list API with event start dates and track metadata. Homepage featured events and the event directory now use the real API-backed provider with loading/error/empty states; fabricated participant counts were removed.

## Public event detail recovery (2026-12-23)

- Expanded the public event detail API to return schedule items, prizes, FAQs, rules, and tracks from their event-scoped tables.
- Migrated the event detail page off removed mock selectors to eventsApi.getBySlug; it now handles loading, unavailable records, and missing schedule/rules without fabricating values.
- Event entry now checks the signed-in user membership for this event, routes existing judges/organizers/participants to their workspaces, and uses the authenticated event join endpoint for new participant memberships.
- Targeted ESLint passed for the public event API and detail page. Unit tests passed (1 file, 5 tests). Full TypeScript still fails elsewhere in the legacy frontend, but the public event detail page, its API route, and shared service showed no TypeScript diagnostics in the latest run.

## Public Hall of Champions recovery (2026-12-23)

- Replaced client-side mock ranking calculations with the public results API and its immutable published snapshot.
- The page now renders only the sanitized snapshot payload; it does not query submissions, teams, evaluations, rubric data, or draft scores directly from the browser.
- Removed the sample-results shortcut from unpublished events. Track filters, criteria averages, awards, scores, and links now come only from the approved snapshot, respecting server-side visibility settings.
- Targeted ESLint passed for the migrated results page. The latest full TypeScript run still fails in other legacy files, but it reported no diagnostics in the results page or shared results API types.

## Participant dashboard recovery (2026-12-23)

- Replaced mock shared-state reads with real team, submission, announcement, and event-detail API requests.
- Dashboard now derives progress from the user team and saved submission, handles unavailable/loading states, and uses actual schedule cutoffs and team membership data.
- Removed references to the deleted mock selectors, demo invite code, participant-count/date/rules fields that are not part of the shared event summary.
- Targeted ESLint passed; the full TypeScript command still exits non-zero due to remaining legacy pages, but reported no diagnostics for the participant dashboard or shared service types.
- The unit test suite was previously verified 5/5 on this recovery branch; no production database or deployment changes were made.

## Participant team management recovery (2026-12-23)

- Migrated the participant team workspace off the removed mock context. It now loads the signed-in participant's own team, roster, active join-code metadata, and pending invitations through the event-scoped team API.
- Added real create-team and join-by-code actions, leader-only join-code rotation/revocation, leader-only email invitations, and member leave actions. Leaving as leader uses the existing atomic longest-standing-member succession rule.
- The plaintext join code is returned only when created/rotated and is not recoverable from stored code hashes. The UI explains this rather than attempting to read a secret code back.
- Added a dedicated email-invitation acceptance page. Invitation links now include the event slug, preserve their return path through login/registration, and accept only for the verified invited email. The invitee must hold or join the event as a participant before the invitation is accepted.
- Restricted roster email display to the team leader at the API response layer; non-leader members receive names/roles without other members email addresses. Organizer roster access remains on its separate organizer-only endpoint.
- Hardened the public event detail API to serve public events only and select only public fields needed by the UI; private contact email, publication identifiers, reveal fields, and unrelated schedule/rule columns are no longer exposed.
- Targeted ESLint passed across all team, invitation, auth redirect, and event-detail files. Unit tests passed (1 file, 5 tests). Full TypeScript still exits non-zero due to unresolved legacy pages elsewhere; no diagnostics were reported in the changed team/invitation/auth/event-detail files in the latest run.
- No Supabase migration was applied, no database state was changed, and no deployment or push occurred.

## Participant submission recovery (2026-12-23)

- Replaced the five-step Mission Scrolls wizard mock-state dependencies with the real event-scoped submission GET/PUT endpoints. Drafts persist to PostgreSQL, and only the team leader sees edit/save/upload/submit controls.
- Added a shared mapper for database submission rows, private file metadata, and receipts. The preview validates only editable submission content and displays the current saved record to all team members.
- Connected supporting files to the server-issued signed upload URL, direct browser upload to the private submission-files bucket, authenticated confirmation, signed downloads, and leader-only deletion. The uploader now respects the event MIME allowlist and configured file-size limit; pending uploads are not presented as judge-visible attachments.
- Connected final submission to the verified-email API and atomic leader-only/schedule-gated submit_submission_atomic RPC. Locked submissions display a read-only state; the status page reads the real receipt code and SHA-256 digest instead of generating a local/demo receipt.
- Added three submission-mapping unit tests. The full unit suite passes (2 files, 8 tests). Targeted ESLint passed for the wizard, preview, status, mapping helper, file uploader, event schedule API, and shared service.
- The latest full TypeScript check continues to fail in other legacy workspace files but reported no diagnostics in the changed submission flow. No remote migration, database mutation, push, or deployment was performed.

## Organizer command dashboard recovery (2026-12-23)

- Replaced the organizer dashboard mock-state calculations with the organizer dashboard and judge-summary APIs. Registration, team, submission, assignment, evaluation completion/pending, and conflict figures now come from the server.
- Removed client-side ranking/tie calculations and any pre-reveal tie/rank indicators. The screen shows only operational completion counts and judge workload; evaluation content stays behind the reveal-gated insights endpoint.
- Removed the mock stage mutation control; event progression is displayed as server state, while schedule/configuration changes remain on audited API-backed management pages.
- Connected announcement posting to the event announcements API and shows success only after the server accepts the announcement.
- Sanitized the dashboard recent-audit payload to omit raw old/new values and entity identifiers. The full audit endpoint now withholds actor identity, entity identifiers, and old/new values during blind judging, exposing those fields only after official reveal.
- Targeted ESLint passed for the dashboard and both organizer dashboard/audit API routes. The latest filtered typecheck reported no diagnostics for these files; unit tests remain green at 2 files, 8 tests.
- No migration, remote database change, push, or deployment was performed.

## Organizer event setup recovery (2026-12-23)

- Migrated the Command Hall event setup page to the organizer-only setup API. General details, all ten event schedule milestones, track configuration, team rules, submission constraints, judging settings, and publication visibility now save through server endpoints.
- Schedule inputs use IANA time zones and convert the organizer-entered local times to absolute ISO timestamps. The schedule API records each changed field and notifies active event members.
- Added organizer-only atomic track management with a PostgreSQL RPC migration. A track cannot be removed while an existing team or submission references it; duplicate names/IDs and cross-event track IDs are rejected.
- Added safe RPC error mappings for track conflicts and validation errors. Official evaluation reveal remains a separate audited action, not a freely editable setup toggle.
- Targeted ESLint passed for the setup page, event setup/track routes, schema, service adapter, and RPC error mapper. The unit suite passes 8/8 tests. Full TypeScript still reports 131 diagnostics in remaining legacy organizer pages and mock seed data; no diagnostics were reported in the event setup slice.
- Migration 007 is added to the repository but has not been applied to any Supabase database. No push, deployment, production migration, or database mutation was performed.

## Organizer registries and judge assignment board recovery (2026-12-23)

- Replaced organizer judge roster mock-state dependencies with the real judges endpoint, including event-scoped workload, conflict summaries, and pending invitations. Invitation creation now reports provider delivery truthfully and only exposes a secure invitation URL when email delivery is unavailable.
- Added the event-invitation acceptance flow and safe internal redirect continuity through sign-in/registration. The server binds invitation acceptance to the invited verified email and grants only the invited event role. The selected-event provider can load the newly authorized private event after acceptance.
- Replaced the organizer assignment board with server-side judging progress and judge roster data. Organizers manually select exactly the configured panel size, cannot select a judge with a declared conflict, and save through the audited assignment API. The page exposes no individual evaluations or pre-reveal ranking/tie information.
- Replaced organizer submissions and teams pages with event-scoped API data. Submission reopening requires a reason and revised deadline through the audited server endpoint. Organizer team roster remains read-only; team creation, invitations, and succession remain participant-side APIs.
- Targeted validation commands were run for the migrated judge, assignment, event invitation, organizer team, and organizer submission pages. Full repository TypeScript remains blocked by other unconverted pages; no production deployment or remote database migration was attempted.

## Judge Review Chamber recovery (2026-12-23)

- Replaced the judge dashboard with the event-scoped assignment API. Judges see only their assigned dossiers and their own submission status; peer scores, comments, draft activity, and evaluation progress are not exposed.
- Added a judge dossier workspace backed by the assigned-submission endpoint. It displays the complete judge-visible project brief, only confirmed supporting files, and signed downloads.
- Added criterion score/rationale entry, private draft save, and final evaluation submission through separate judge endpoints. Drafts may be saved before the judging window opens; final submission is enabled only while the server reports the official judging window open. The server remains authoritative for the deadline and assignment extension.
- Draft and final validation are separate: draft saves may be incomplete, while final submissions require every criterion score, all required written rationales, and an overall summary. Submitted evaluations are read-only.
- Added conflict-of-interest declaration and recusal from the assigned dossier. The UI does not expose any other judge's evaluation.
- The judge review UI uses only the assigned-dossier endpoint. No migration, remote database change, push, or deployment was performed.

## Judge evaluation and private receipt recovery (2026-12-23)

- Replaced the judge Review Chamber dashboard with the assigned-dossiers API; only the current judge's own assignments and statuses are displayed.
- Added the assigned dossier workspace with the full judge-visible project brief and confirmed supporting files via signed downloads.
- Draft evaluation saving and final evaluation submission use separate API operations. Drafts may be incomplete and may be saved before the official judging window; final submission requires every criterion score, required comments, and an overall summary, and is enabled only while the judging window is open.
- Weighted score preview normalizes each criterion score to its max score before applying the configured percentage weight. Closed judging windows disable both draft edits and final submission; server-side schedule/extension checks remain authoritative.
- Conflict declaration records a reason and recuses the judge from that assignment. Submitted evaluations are locked and displayed read-only.
- Replaced judge Insights mock-state dependencies with the own-evaluations API. It shows only the current judge's own criterion scores/comments, summary, and receipt timestamps, never peer statistics or evaluations, even after reveal.
- No remote database change, migration, push, or deployment was performed.


## Local compile and lint recovery (2026-12-23)

- Fixed the context provider value to expose its existing event-loading callback.
- Restored the judge review route from the API-backed judge project review implementation so Next.js recognizes it as a valid page module.
- Added the missing evaluation draft status to the shared evaluation status type and removed obsolete demo-account properties from mock seed fixtures.
- Added the evaluation update timestamp to the judge receipt API response and frontend contract.
- Removed unused imports and values and corrected lint issues in organizer assignment and countdown components.
- Full unit tests passed (2 files, 8 tests).
- Full ESLint passed with zero errors and zero warnings.
- Optimized production build passed; Next.js compiled and generated the application route manifest successfully.
- Final TypeScript verification passed after the final cleanup.
- No Git push, Supabase migration, or deployment was performed.
\n