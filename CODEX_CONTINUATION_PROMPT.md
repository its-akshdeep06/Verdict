# VERDICT — Resume interrupted full-stack implementation

The previous implementation was interrupted because Antigravity credits ran out. This is a continuation, NOT a restart.

## First: inspect current state
Inspect git status, git diff, current branch/commit, all changed/untracked files, package.json, Supabase configuration, all existing migrations, API routes, server services, frontend integrations and tests. Inspect any existing implementation notes.

Create/update IMPLEMENTATION_STATUS.md with a feature-by-feature completion matrix. Do not stop after the audit; use it to resume work immediately.

## Preserve existing work
- Do not reset, clean, discard or overwrite user changes.
- Do not recreate migrations, tables, policies, endpoints or packages already present.
- Do not overwrite .env.local or expose secrets.
- Preserve the existing frontend design and all current routes.
- Do not force-push or rewrite Git history.

## Continue the complete implementation
Use the attached VERDICT One-Shot Full-Stack Implementation Brief as the authoritative product and architecture specification.

Complete and integrate all remaining work:
1. Supabase SSR, cookie/session handling and authentication.
2. Event-scoped roles, invitations and authorization.
3. Teams, join codes, capacity enforcement and automatic leadership transfer to the longest-standing remaining member.
4. Leader-only submission editing, drafts, final submission and private Storage.
5. Editable event schedules with timezone-aware deadlines and audit history.
6. Judge invitations, manual assignments and conflict recusal.
7. Pre-judging drafts; final evaluation submission only during the configured judging window.
8. Immutable rubric versions and audited evaluation corrections.
9. Blind judging: organizers cannot see individual scores/comments before reveal; judges can never see peer evaluations, including after reveal.
10. Post-reveal organizer Evaluation Insights.
11. Separate tie-break round with one dedicated score; if still tied, retain shared rank.
12. Server-side scoring, scheduled publication gates, immutable snapshots and audited corrections/unpublication/republishing.
13. Append-only audit logs and persistent notifications.
14. Replace production localStorage/mock persistence with real API integration while preserving the existing UI.
15. Complete unit, API, RLS and Playwright E2E tests.

## Verify carefully
- Inspect all existing migrations before adding new ones.
- Verify migration ordering, idempotency, constraints and RLS.
- Never apply untested/destructive migrations to remote Supabase.
- Use local Supabase/Docker if available; if unavailable, continue independent implementation and report the exact blocker.
- Run typecheck, lint, build and tests; fix failures. Never fabricate test results.
- Check server-side authorization, not merely hidden UI controls.
- Do not expose peer scores, pre-reveal organizer score data, private files or unpublished results.

## Deployment
Vercel is the only application hosting provider. Preserve https://verdict001.vercel.app/. Prepare Preview only after checks pass. Do not promote to Production or change the production domain automatically.

## Execution instruction
The user has authorized the entire build in one continuous run. Do not ask for approval between internal engineering stages. Do not return only a plan or audit. Continue implementation until complete or genuinely blocked by an external credential/permission.

Update IMPLEMENTATION_STATUS.md as work progresses so another interruption can resume safely.

At the end report completed work, files changed, migrations and application status, actual test/build/typecheck/lint outcomes, missing environment variable NAMES only, external manual steps, Preview status, and confirmation Production was not promoted.

RESUME IMPLEMENTING NOW.
