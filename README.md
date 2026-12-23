# VERDICT

**Transparent Judging. Secure Results.**

VERDICT is a hackathon management and independent judging platform. It brings event setup, participant registration, team submissions, judge assignments, independent evaluations, audit history, and organizer-controlled results into one application.

- **Live application:** https://verdict001.vercel.app
- **Source code:** https://github.com/its-akshdeep06/Verdict
- **Hosting:** Vercel
- **Database and authentication:** Supabase

## What the platform does

### Participants
- Browse public events and register with an email/password account.
- Create or join an event team using an invitation.
- Invite teammates by email or share a team join code.
- Complete, save, preview, and submit a project.
- View the submission status and receipt.

Only the team leader can edit or submit the team's project. Other team members can view it.

### Judges
- Accept an event-specific judge invitation.
- View only projects assigned to them.
- Save private drafts and submit evaluations during the configured judging window.
- Declare a conflict of interest.
- Review their own evaluation receipts and statuses.

Judges cannot view other judges' scores or comments.

### Organizers
- Create and configure events, schedules, tracks, team rules, and judging settings.
- Invite other organizers and judges.
- Review teams and submissions and assign judges to projects.
- Configure and version judging rubrics.
- Monitor judging progress without seeing individual evaluations before the official reveal.
- Manage tie-breaks, review publication readiness, and publish results.

Important event changes and authorized corrections are recorded in the audit history. Public results remain unavailable until an organizer publishes them.

## Technology

| Layer | Technology |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS |
| Motion | Framer Motion |
| Icons | Lucide React |
| Authentication | Supabase Auth with server-side session handling |
| Database | Supabase PostgreSQL |
| File storage | Private Supabase Storage bucket for submission files |
| Transactional email | Resend (optional) |
| Hosting | Vercel |

The application uses server-side API routes for event-scoped operations. Authorization is enforced by server-side role and membership checks, together with database policies and workflow functions.

## Run locally

### Requirements

- Node.js (use an active LTS release)
- npm
- A Supabase project

### Install

```bash
git clone https://github.com/its-akshdeep06/Verdict.git
cd Verdict
npm ci
```

Create a local environment file:

**PowerShell**
```powershell
Copy-Item .env.example .env.local
```

**macOS / Linux**
```bash
cp .env.example .env.local
```

Set the required Supabase values in `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Then start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Browser-safe Supabase publishable key |
| `NEXT_PUBLIC_APP_URL` | No | Canonical application URL for links; defaults to the Vercel deployment URL when available |
| `RESEND_API_KEY` | No | Enables transactional invitation email through Resend |
| `EMAIL_FROM` | No | Verified sender address used by Resend |

Never commit `.env.local`, service-role keys, database passwords, or other secrets. The browser should use only the publishable key; privileged operations belong on the server.

## Database setup

Database schema changes are versioned in `supabase/migrations/`. The repository includes migrations for identity and event governance, teams and invitations, submissions and private storage, judging and rubrics, results and tie-breaks, workflow hardening, event configuration, and existing-event backfills.

For a new Supabase project:

1. Create the project and configure its authentication settings and allowed redirect URLs.
2. Link the Supabase CLI to that project.
3. Apply the migrations in `supabase/migrations/` in filename order.
4. Configure the required environment variables in the application environment.
5. Verify the configured storage bucket and authentication email flow before inviting real users.

The production application is already connected to its deployed Supabase project. Do not point a local development environment at production unless that is intentional.

## Checks

The repository currently includes a Vitest unit suite for scoring, schedule rules, and submission-data mapping.

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Available scripts:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run the unit tests |

API integration, database-policy, and browser end-to-end tests are not currently included in the automated test suite.

## Deployment

The production application is hosted on Vercel:

**https://verdict001.vercel.app**

The GitHub repository is connected to the Vercel project. Pushes to the production branch trigger a Vercel deployment. Configure the required Supabase environment variables in Vercel for each environment. Add the Resend variables only when transactional invitation email is enabled.

For deployment settings and build output, use the Vercel project dashboard rather than adding credentials or deployment tokens to this repository.
