# Verdict — Product Truth

Verdict is an independent hackathon submission, blind judging, and verified results platform.

## Core Workspaces
- **Participant Workspace:** team creation or join code, five-step saved project submission, exact judge-facing preview, deadline enforcement, and submission receipts.
- **Judge Workspace:** assignment-only project access enforced via Supabase RLS, blind independent rubric scoring, conflict-of-interest recusal, draft saving, and review receipts.
- **Organizer Workspace:** event setup, track and rubric versioning, conflict-aware assignments, post-reveal Evaluation Insights, audit trail, tie-break tracking, and approval-gated publication.

## Evaluation Principle
Verdict never labels or penalizes a judge as wrong, biased, or flagged when scores diverge. After judging closes and results are revealed, every reviewer's score and written reasoning appear side by side so the panel can weigh every perspective fairly before publishing final standings.

## Constraints
- Zero hardcoded business data or sample events on public routes; all events come live from `/api/v1/events`.
- Elevated roles (judge, organizer) are invitation-controlled; public registration creates participant accounts only.
- Live events require Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
