/**
 * Asynchronous typed frontend API adapter for VERDICT.
 * Every operation calls same-origin Next.js Route Handlers under /api/v1.
 * Production builds NEVER read or write mock business records to localStorage.
 */

export interface ApiErrorShape {
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorShape; status: number };

async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiResult<T>> {
  try {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(path, {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });

    const json = await res.json().catch(() => null);
    if (!json || typeof json.ok !== "boolean") {
      return {
        ok: false,
        status: res.status,
        error: {
          code: "INTERNAL_ERROR",
          message: "Unexpected response from server.",
        },
      };
    }

    if (!json.ok) {
      return {
        ok: false,
        status: res.status,
        error: json.error ?? {
          code: "INTERNAL_ERROR",
          message: "Request failed.",
        },
      };
    }

    return { ok: true, data: json.data as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: {
        code: "NETWORK_ERROR",
        message:
          err instanceof Error
            ? err.message
            : "Network error while contacting VERDICT server.",
      },
    };
  }
}

export const authApi = {
  signup: (payload: { name: string; email: string; password: string; acceptTerms: true }) =>
    apiFetch<{ userId: string | null; emailVerificationRequired: boolean; role: "participant" }>(
      "/api/v1/auth/signup",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  login: (payload: { email: string; password: string }) =>
    apiFetch<{
      user: { id: string; email: string };
      memberships: { eventId: string; role: "participant" | "judge" | "organizer" }[];
    }>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => apiFetch<{ signedOut: boolean }>("/api/v1/auth/logout", { method: "POST" }),
  forgotPassword: (email: string) =>
    apiFetch<{ message: string }>("/api/v1/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (password: string) =>
    apiFetch<{ updated: boolean }>("/api/v1/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  me: () =>
    apiFetch<{
      id: string;
      email: string;
      emailVerified: boolean;
      fullName: string;
      title: string | null;
      organization: string | null;
      memberships: { eventId: string; role: "participant" | "judge" | "organizer"; joinedAt: string }[];
      memberEvents: Array<{
        id: string; slug: string; docket_code: string; name: string; tagline: string;
        description: string; organizer_org: string; location: string;
        format: "Online" | "Hybrid" | "In-Person"; status: string; featured: boolean;
        iana_timezone: string; event_start: string | null; tracks: Array<{ id: string; name: string }>;
      }>;
    }>("/api/v1/me"),
};

export const eventsApi = {
  create: (payload: {
    name: string; tagline: string; description: string; organizerOrg: string; contactEmail: string;
    location: string; format: "Online" | "Hybrid" | "In-Person"; timezone: string; eligibility: string;
    schedule: Record<string, string>; tracks: Array<{ name: string; description: string; position: number }>;
    rules: { soloAllowed: boolean; minTeamSize: number; maxTeamSize: number; judgesRequiredPerProject: number; scoreScaleMax: number };
  }) => apiFetch<{ event: { id: string; slug: string; docketCode: string; name: string; status: string } }>(
    "/api/v1/events", { method: "POST", body: JSON.stringify(payload) }
  ),
  list: () =>
    apiFetch<{
      events: Array<{
        id: string;
        slug: string;
        docket_code: string;
        name: string;
        tagline: string;
        description: string;
        organizer_org: string;
        location: string;
        format: "Online" | "Hybrid" | "In-Person";
        status: string;
        featured: boolean;
        iana_timezone: string;
        created_at: string;
        event_start: string | null;
        tracks: Array<{ id: string; name: string }>;
      }>;
    }>("/api/v1/events"),
  getBySlug: (slug: string) =>
    apiFetch<{
      event: {
        id: string;
        slug: string;
        docket_code: string;
        name: string;
        tagline: string;
        description: string;
        organizer_org: string;
        location: string;
        format: "Online" | "Hybrid" | "In-Person";
        status: string;
        featured: boolean;
        iana_timezone: string;
        is_public: boolean;
      };
      schedule: { event_starts_at: string | null; submission_opens_at: string | null; submission_closes_at: string | null; team_formation_closes_at: string | null; judging_closes_at: string | null; submission_window_state: "before" | "open" | "closed"; server_now: string } | null;
      rules: {
        eligibility: string;
        solo_allowed: boolean;
        min_team_size: number;
        max_team_size: number;
        accepted_mime_types: string[];
        max_upload_size_mb: number;
        late_policy: string;
        judges_required_per_project: number;
        score_scale_max: number;
      } | null;
      tracks: Array<{ id: string; name: string; description: string; instructions: string | null; position: number }>;
      scheduleItems: Array<{ id: string; phase: string; title: string; display_time: string; description: string; position: number }>;
      prizes: Array<{ id: string; rank_label: string; title: string; amount: string; notes: string | null; position: number }>;
      faqs: Array<{ id: string; question: string; answer: string; position: number }>;
    }>("/api/v1/events/" + encodeURIComponent(slug)),
  getPublishedResults: (slug: string) =>
    apiFetch<{
      published: boolean;
      event: { id: string; slug: string; name: string; status: string };
      snapshot: {
        id: string;
        version_number: number;
        published_at: string;
        payload: {
          eventName: string;
          eventSlug: string;
          ianaTimezone: string;
          criteria: Array<{ id: string; name: string; weight: number; maxScore: number }>;
          leaderboard: Array<{
            rank: number;
            docketId: string;
            title: string;
            tagline: string;
            teamName: string;
            trackName: string;
            finalScore: number;
            isTied: boolean;
            awards: string[];
            criterionAverages: Record<string, number>;
            githubUrl: string | null;
            liveDemoUrl: string | null;
          }>;
        };
      } | null;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/results`),
  join: (slug: string) =>
    apiFetch<{ eventId: string; role: string; alreadyMember: boolean }>(
      `/api/v1/events/${encodeURIComponent(slug)}/join`,
      { method: "POST" }
    ),
  acceptEventInvitation: (token: string) =>
    apiFetch<{ event_id: string; role: "judge" | "organizer" }>(
      `/api/v1/invitations/${encodeURIComponent(token)}/accept`,
      { method: "POST" }
    ),
  announcements: (slug: string) =>
    apiFetch<{
      announcements: Array<{
        id: string;
        title: string;
        body: string;
        pinned: boolean;
        author_id: string;
        created_at: string;
      }>;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/announcements`),
  postAnnouncement: (slug: string, payload: { title: string; body: string; pinned: boolean }) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/announcements`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const teamsApi = {
  getMine: (slug: string) =>
    apiFetch<{
      team: {
        id: string;
        eventId: string;
        trackId: string | null;
        name: string;
        leaderId: string | null;
        status: string;
        createdAt: string;
        isLeader: boolean;
      } | null;
      members: Array<{
        userId: string;
        name: string;
        email: string;
        roleLabel: string;
        isLeader: boolean;
        joinedAt: string;
      }>;
      activeJoinCode: {
        id: string;
        expires_at: string;
        max_uses: number | null;
        use_count: number;
      } | null;
      pendingInvitations: Array<{
        id: string;
        email: string;
        expires_at: string;
        created_at: string;
      }>;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/team/me`),
  listAll: (slug: string) =>
    apiFetch<{ teams: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/teams`
    ),
  create: (slug: string, payload: { name: string; trackId: string }) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/teams`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  joinByCode: (slug: string, code: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/teams/join-by-code`, {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  leave: (teamId: string) =>
    apiFetch<{ team_id: string; new_leader_id: string | null }>(
      `/api/v1/teams/${encodeURIComponent(teamId)}/leave`,
      { method: "POST" }
    ),
  rotateJoinCode: (teamId: string, expiresInHours = 72, maxUses?: number) =>
    apiFetch<{ code: string; expiresAt: string }>(
      `/api/v1/teams/${encodeURIComponent(teamId)}/join-code/rotate`,
      {
        method: "POST",
        body: JSON.stringify({ expiresInHours, ...(maxUses ? { maxUses } : {}) }),
      }
    ),
  revokeJoinCode: (teamId: string) =>
    apiFetch<{ revoked: boolean }>(
      `/api/v1/teams/${encodeURIComponent(teamId)}/join-code`,
      { method: "DELETE" }
    ),
  inviteByEmail: (teamId: string, email: string) =>
    apiFetch<{ invitation: { id: string; email: string; expires_at: string }; inviteUrl: string; emailDelivery: { sent: boolean; reason?: string } }>(
      `/api/v1/teams/${encodeURIComponent(teamId)}/invitations`,
      { method: "POST", body: JSON.stringify({ email }) }
    ),
  acceptEmailInvite: (token: string) =>
    apiFetch(`/api/v1/team-invitations/${encodeURIComponent(token)}/accept`, {
      method: "POST",
    }),
};

export const submissionsApi = {
  getMine: (slug: string) =>
    apiFetch<{
      teamId: string | null;
      teamName?: string;
      isLeader: boolean;
      submission: Record<string, unknown> | null;
      files: Array<{
        id: string;
        original_filename: string;
        mime_type: string;
        size_bytes: number;
        category: string;
        upload_status: string;
        created_at: string;
      }>;
      receipt: {
        id: string;
        receipt_code: string;
        content_sha256: string;
        submitted_at: string;
      } | null;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/submission/me`),
  saveDraft: (slug: string, draft: Record<string, unknown>) =>
    apiFetch<{ submission: Record<string, unknown> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/submission/me`,
      { method: "PUT", body: JSON.stringify(draft) }
    ),
  submitFinal: (submissionId: string) =>
    apiFetch(`/api/v1/submissions/${encodeURIComponent(submissionId)}/submit`, {
      method: "POST",
    }),
  requestUploadUrl: (
    submissionId: string,
    payload: { filename: string; mimeType: string; sizeBytes: number; category: string }
  ) =>
    apiFetch<{ file: { id: string }; uploadUrl: string; token: string; path: string }>(
      `/api/v1/submissions/${encodeURIComponent(submissionId)}/files/upload-url`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  confirmUpload: (submissionId: string, fileId: string) =>
    apiFetch(`/api/v1/submissions/${encodeURIComponent(submissionId)}/files/confirm`, {
      method: "POST",
      body: JSON.stringify({ fileId }),
    }),
  getDownloadUrl: (submissionId: string, fileId: string) =>
    apiFetch<{ downloadUrl: string; expiresInSeconds: number; filename: string }>(
      `/api/v1/submissions/${encodeURIComponent(submissionId)}/files/${encodeURIComponent(fileId)}/download-url`
    ),
  deleteFile: (submissionId: string, fileId: string) =>
    apiFetch(
      `/api/v1/submissions/${encodeURIComponent(submissionId)}/files/${encodeURIComponent(fileId)}`,
      { method: "DELETE" }
    ),
  listAllForOrganizer: (slug: string) =>
    apiFetch<{ submissions: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/submissions`
    ),
  reopen: (submissionId: string, payload: { reason: string; newDeadlineAt: string }) =>
    apiFetch(`/api/v1/submissions/${encodeURIComponent(submissionId)}/reopen`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const judgeApi = {
  assignments: (slug: string) =>
    apiFetch<{
      event: { id: string; slug: string; name: string; status: string; ianaTimezone: string; isRevealed: boolean };
      schedule: Record<string, string> | null;
      assignments: Array<{
        id: string;
        submissionId: string;
        status: string;
        extensionDeadlineAt: string | null;
        judgingWindow: "before" | "open" | "closed";
        submission: {
          id: string;
          docketId: string;
          title: string;
          tagline: string;
          trackId: string | null;
        } | null;
      }>;
      hasOpenTieBreakAssignment: boolean;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/judge/assignments`),
  getDossier: (submissionId: string) =>
    apiFetch<{
      assignment: { id: string };
      judgingWindow: "before" | "open" | "closed";
      submission: {
        id: string;
        docket_id: string;
        title: string;
        tagline: string;
        problem: string;
        solution: string;
        tech_stack: string[] | null;
      };
      files: Array<{ id: string; mime_type: string; size_bytes: number; category: string }>;
      rubricVersionId: string | null;
      rubric: Array<{
        id: string;
        position: number;
        name: string;
        description: string;
        weight: number;
        max_score: number;
        required_comment: boolean;
      }>;
      evaluation: {
        id: string;
        status: string;
        overallSummary: string;
        submittedAt: string | null;
        updatedAt: string;
        scoresByCriterion: Record<string, number>;
        commentsByCriterion: Record<string, string>;
      } | null;
    }>(`/api/v1/judge/submissions/${encodeURIComponent(submissionId)}`),
  declareConflict: (assignmentId: string, reason: string) =>
    apiFetch(`/api/v1/judge/assignments/${encodeURIComponent(assignmentId)}/conflict`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  saveDraft: (
    assignmentId: string,
    payload: {
      scoresByCriterion: Record<string, number>;
      commentsByCriterion: Record<string, string>;
      overallSummary?: string;
    }
  ) =>
    apiFetch(`/api/v1/judge/assignments/${encodeURIComponent(assignmentId)}/evaluation`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  submitEvaluation: (
    assignmentId: string,
    payload: {
      scoresByCriterion: Record<string, number>;
      commentsByCriterion: Record<string, string>;
      overallSummary?: string;
    }
  ) =>
    apiFetch(`/api/v1/judge/assignments/${encodeURIComponent(assignmentId)}/evaluation/submit`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  ownInsights: (slug: string) =>
    apiFetch<{
      event: { id: string; name: string; status: string };
      ownEvaluations: Array<{
        id: string;
        submissionId: string;
        submission: { id: string; docket_id: string; title: string; tagline: string } | null;
        status: string;
        overallSummary: string | null;
        submittedAt: string | null;
        updatedAt: string;
        criteriaScores: Array<{
          criterionId: string;
          name: string;
          weight: number;
          maxScore: number;
          score: number;
          comment: string;
        }>;
      }>;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/judge/insights`),
  submitTieBreakScore: (
    roundId: string,
    payload: { submissionId: string; score: number; comment: string }
  ) =>
    apiFetch(`/api/v1/tie-breaks/${encodeURIComponent(roundId)}/scores`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const organizerApi = {
  dashboard: (slug: string) =>
    apiFetch<{
      event: { id: string; slug: string; name: string; docketCode: string; status: string; ianaTimezone: string; isRevealed: boolean };
      schedule: Record<string, string> | null;
      counts: {
        participants: number;
        teams: number;
        submissionsTotal: number;
        submissionsFinalized: number;
        judges: number;
        assignmentsTotal: number;
        evaluationsCompleted: number;
        evaluationsPending: number;
        conflictsDeclared: number;
      };
      recentAudit: Array<Record<string, unknown>>;
    }>(`/api/v1/events/${encodeURIComponent(slug)}/organizer/dashboard`),
  getSetup: (slug: string) =>
    apiFetch<{
      event: {
        id: string;
        slug: string;
        docket_code: string;
        name: string;
        tagline: string;
        description: string;
        organizer_org: string;
        contact_email: string;
        location: string;
        format: "Online" | "Hybrid" | "In-Person";
        status: string;
        featured: boolean;
        iana_timezone: string;
      };
      schedule: {
        registration_opens_at: string;
        registration_closes_at: string;
        team_formation_closes_at: string;
        event_starts_at: string;
        event_ends_at: string;
        submission_opens_at: string;
        submission_closes_at: string;
        judging_starts_at: string;
        judging_closes_at: string;
        results_announcement_at: string;
      };
      rules: {
        eligibility: string;
        solo_allowed: boolean;
        min_team_size: number;
        max_team_size: number;
        accepted_mime_types: string[];
        max_upload_size_mb: number;
        late_policy: string;
        judges_required_per_project: number;
        score_scale_max: number;
        public_show_criterion_averages: boolean;
        public_show_approved_feedback: boolean;
        public_show_links: boolean;
      };
      tracks: Array<{ id: string; name: string; description: string; instructions: string | null; position: number }>;
    }>("/api/v1/events/" + encodeURIComponent(slug) + "/setup"),
  updateTracks: (
    slug: string,
    tracks: Array<{ id: string; name: string; description: string; instructions: string | null; position: number }>
  ) =>
    apiFetch<{ tracks: Array<{ id: string; name: string; description: string; instructions: string | null; position: number }> }>(
      "/api/v1/events/" + encodeURIComponent(slug) + "/tracks",
      { method: "PUT", body: JSON.stringify({ tracks }) }
    ),  updateSetup: (slug: string, patch: Record<string, unknown>) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/setup`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  updateSchedule: (slug: string, patch: Record<string, unknown>) =>
    apiFetch<{ updated: boolean; changesRecorded: number }>(
      `/api/v1/events/${encodeURIComponent(slug)}/schedule`,
      { method: "PATCH", body: JSON.stringify(patch) }
    ),
  organizers: (slug: string) =>
    apiFetch<{ organizers: Array<{ id: string; name: string; email: string; joinedAt: string }>; pendingInvitations: Array<{ id: string; email: string; invitee_name: string | null; invitee_title: string | null; invitee_organization: string | null; expires_at: string; created_at: string }> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/organizers`
    ),
  judges: (slug: string) =>
    apiFetch<{ judges: Array<Record<string, unknown>>; pendingInvitations: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/judges`
    ),
  inviteJudge: (
    slug: string,
    payload: {
      email: string;
      role: "judge" | "organizer";
      name?: string;
      title?: string;
      organization?: string;
      expertise?: string[];
    }
  ) =>
    apiFetch<{ invitation: Record<string, unknown>; inviteUrl: string; emailDelivery: { sent: boolean; reason?: string } }>(
      `/api/v1/events/${encodeURIComponent(slug)}/judges/invitations`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  saveAssignments: (slug: string, submissionId: string, judgeIds: string[]) =>
    apiFetch(
      `/api/v1/events/${encodeURIComponent(slug)}/submissions/${encodeURIComponent(submissionId)}/assignments`,
      { method: "PUT", body: JSON.stringify({ judgeIds }) }
    ),
  extendAssignment: (assignmentId: string, payload: { newDeadlineAt: string; reason: string }) =>
    apiFetch(`/api/v1/judge/assignments/${encodeURIComponent(assignmentId)}/extend`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  rubricVersions: (slug: string) =>
    apiFetch<{ versions: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/rubric/versions`
    ),
  createRubricVersion: (slug: string, criteria: Array<Record<string, unknown>>) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/rubric/versions`, {
      method: "POST",
      body: JSON.stringify({ criteria }),
    }),
  judgingProgress: (slug: string) =>
    apiFetch<{ requiredJudgesPerProject: number; projects: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/organizer/judging-progress`
    ),
  enableReveal: (slug: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/reveal`, { method: "POST" }),
  insights: (slug: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/organizer/insights`),
  authorizeRevision: (evaluationId: string, reason: string) =>
    apiFetch(`/api/v1/evaluations/${encodeURIComponent(evaluationId)}/authorize-revision`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  addInsightNote: (slug: string, submissionId: string, note: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/insights/notes`, {
      method: "POST",
      body: JSON.stringify({ submissionId, note }),
    }),
  tieBreaks: (slug: string) =>
    apiFetch<{ rounds: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/tie-breaks`
    ),
  initiateTieBreak: (slug: string, payload: { submissionIds: string[]; judgeIds: string[]; reason?: string }) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/tie-breaks`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  completeTieBreak: (roundId: string, outcomeSummary: string) =>
    apiFetch(`/api/v1/tie-breaks/${encodeURIComponent(roundId)}/complete`, {
      method: "POST",
      body: JSON.stringify({ outcomeSummary }),
    }),
  resultsPreview: (slug: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/results/preview`),
  recordException: (slug: string, payload: { submissionId: string; reason: string }) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/results/exceptions`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  setAward: (slug: string, payload: { submissionId: string; label: string }) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/results/awards`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  publishResults: (slug: string, correctionReason?: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/results/publish`, {
      method: "POST",
      body: JSON.stringify(correctionReason ? { correctionReason } : {}),
    }),
  startResultCorrection: (slug: string, reason: string) =>
    apiFetch(`/api/v1/events/${encodeURIComponent(slug)}/results/start-correction`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  auditLog: (slug: string) =>
    apiFetch<{ logs: Array<Record<string, unknown>> }>(
      `/api/v1/events/${encodeURIComponent(slug)}/audit`
    ),
};

export const notificationsApi = {
  list: () =>
    apiFetch<{
      notifications: Array<{
        id: string;
        event_id: string | null;
        title: string;
        body: string;
        href: string | null;
        read_at: string | null;
        created_at: string;
      }>;
    }>("/api/v1/notifications"),
  markRead: (id: string) =>
    apiFetch(`/api/v1/notifications/${encodeURIComponent(id)}/read`, { method: "POST" }),
  markAllRead: () =>
    apiFetch("/api/v1/notifications/read-all", { method: "POST" }),
};
