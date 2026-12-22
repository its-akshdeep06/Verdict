# VERDICT

**Transparent Judging. Secure Results.**

VERDICT is a modern hackathon management and independent judging platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Framer Motion**.

It unifies the complete hackathon lifecycle across **three authenticated workspaces** plus public event and results pages:

- **Participant — Mission Scrolls**: Team formation, five-step saved submission wizard, exact judge-facing preview, and locked docket receipt.
- **Judge — Review Chamber**: Split-screen independent review workspace, assignment-only access guards, conflict-of-interest recusal, and post-reveal Evaluation Insights.
- **Organizer — Command Hall**: 7-tab event setup, searchable team/submission/judge tables, manual conflict-aware assignments, 100% weight-checked rubric builder, judging progress, Evaluation Insights, tie-break tracking, and controlled leaderboard publishing.
- **Public Website & Hall of Champions**: Editorial landing page with curtain-reveal footer, event directory, event details, and approved public leaderboards. No separate mentor or visitor portals exist.

---

## Core Principles

- **Blind Independent Review**: Judges cannot see peer evaluations before reveal. Unassigned dossiers are blocked by route access guards.
- **Neutral Evaluation Insights**: Differences between independent opinions are shown neutrally with written context—no automated bias flags, no forced consensus, no AI picking winners.
- **Zero-Purple Editorial Design System**: Warm architectural alabaster paper (`#F5F1E8`), obsidian chamber (`#12100E`), carbon ink (`#141210`), signal vermilion (`#B53224`), burnished brass (`#9C6D24`), forest pine (`#1B5A42`), and deep verdigris (`#1E4E5E`).
- **Frontend-Only Ready for Supabase**: All state and mock operations flow through `src/services/verdictService.ts` (`localStorage`-backed mock state) so backend integration can drop in cleanly.

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production Build & Checks

```bash
npm run typecheck
npm run build
npm run start
```

---

## Demo Accounts (Local Mock Data)

Sign in on `/login` or use the built-in profile menu role switcher inside any workspace:

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Participant (Has Draft) | Arjun Mehta | `arjun@kestrellab.dev` | `Password1` |
| Participant (No Team) | Nina Kapoor | `nina@example.org` | `Password1` |
| Judge | Dr. Maya Chen | `maya@civicledger.org` | `Password1` |
| Organizer | Priya Nair | `priya@civicledger.org` | `Password1` |

*Sample events included:* **Civic Ledger 2026** (active, unpublished results, exact 82.5 tie ready for organizer review), **Meridian Systems 2026** (published Hall of Champions leaderboard), and **Foundry Open 2027** (open registration, reveal sealed).

---

## Route Inventory (27 Routes)

- **Public (4)**: `/`, `/events`, `/events/[eventSlug]`, `/events/[eventSlug]/results`
- **Auth (4)**: `/login`, `/register`, `/forgot-password`, `/reset-password`
- **Participant (5)**: `/participant/dashboard`, `/participant/team`, `/participant/submission`, `/participant/submission/preview`, `/participant/submission/status`
- **Judge (4)**: `/judge/dashboard`, `/judge/projects`, `/judge/projects/[submissionId]`, `/judge/insights`
- **Organizer (10)**: `/organizer/dashboard`, `/organizer/event`, `/organizer/teams`, `/organizer/submissions`, `/organizer/judges`, `/organizer/assignments`, `/organizer/rubric`, `/organizer/judging`, `/organizer/insights`, `/organizer/results`

---

## Repository Guide for Contributors & AI Agents

See [`AGENTS.md`](./AGENTS.md) for the complete folder/file inventory, architecture rules, and the mandatory changelog rule for every edit.

---

## Deploying to GitHub / Vercel

1. Initialize and push (see instructions below or push directly to your remote):
   ```bash
   git init
   git add .
   git commit -m "feat: initial VERDICT frontend"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Connect the repository to **Vercel** (zero extra config required—Next.js 16 App Router is auto-detected).
3. When connecting Supabase later, copy `.env.example` to `.env.local` and swap the functions inside `src/services/verdictService.ts`.

---

## License

Prepared as the VERDICT frontend platform codebase. Add your preferred license (`MIT`, `Apache-2.0`, etc.) before public release.
