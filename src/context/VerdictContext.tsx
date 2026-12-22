"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  Announcement,
  Evaluation,
  EventStage,
  JudgeProfile,
  RubricCriterion,
  Submission,
  Team,
  UserAccount,
  UserRole,
  VerdictEvent,
  VerdictState,
} from "@/types/verdict";
import { INITIAL_VERDICT_STATE } from "@/mocks/seed";
import {
  loadPersistedState,
  persistState,
  resetPersistedState,
} from "@/services/verdictService";
import { generateInviteCode } from "@/lib/formatters";
import { calculateRubricTotalWeight } from "@/lib/scoring";

interface AuthResult {
  ok: boolean;
  error?: string;
  role?: UserRole;
  user?: UserAccount;
}

interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

interface VerdictContextValue {
  state: VerdictState;
  hydrated: boolean;
  currentUser: UserAccount | null;
  selectedEvent: VerdictEvent | null;
  currentRole: UserRole | null;

  // Auth & Session
  login: (email: string, password: string) => AuthResult;
  loginAsDemo: (userId: string, eventId?: string) => AuthResult;
  registerParticipant: (name: string, email: string, password: string) => AuthResult;
  logout: () => void;
  selectEvent: (eventId: string | null) => void;
  joinEventAsParticipant: (eventId: string) => ActionResult;
  resetDemoData: () => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Participant: Team
  createTeam: (eventId: string, name: string, trackId: string) => ActionResult;
  joinTeamByCode: (eventId: string, inviteCode: string) => ActionResult;
  regenerateInviteCode: (teamId: string) => ActionResult;

  // Participant: Submission
  saveSubmissionDraft: (teamId: string, eventId: string, draft: Partial<Submission>) => ActionResult;
  submitFinalSubmission: (submissionId: string) => ActionResult;

  // Judge
  declareConflict: (judgeId: string, submissionId: string, reason: string) => ActionResult;
  saveEvaluationDraft: (
    assignmentId: string,
    scores: Record<string, number>,
    comments: Record<string, string>,
    overallSummary?: string
  ) => ActionResult;
  submitEvaluation: (
    assignmentId: string,
    scores: Record<string, number>,
    comments: Record<string, string>,
    overallSummary?: string
  ) => ActionResult;

  // Organizer: Event Setup
  updateEvent: (eventId: string, patch: Partial<VerdictEvent>, auditSummary?: string) => ActionResult;
  updateEventStage: (eventId: string, stage: EventStage) => ActionResult;

  // Organizer: Submissions & Corrections
  reopenSubmission: (submissionId: string, reason: string, newDeadline: string) => ActionResult;
  recordSubmissionCorrection: (submissionId: string, reason: string) => ActionResult;

  // Organizer: Judges & Assignments
  inviteJudge: (
    eventId: string,
    payload: { name: string; email: string; title: string; organization: string; expertise: string[] }
  ) => ActionResult;
  saveProjectAssignments: (eventId: string, submissionId: string, judgeIds: string[]) => ActionResult;

  // Organizer: Rubric
  saveEventRubric: (eventId: string, criteria: RubricCriterion[], exceptionReason?: string) => ActionResult;

  // Organizer: Insights, Revisions, Ties & Results
  authorizeEvaluationRevision: (evaluationId: string, reason: string) => ActionResult;
  addInsightNote: (eventId: string, submissionId: string, note: string) => ActionResult;
  recordTieDecision: (eventId: string, submissionIds: string[], resolution: string) => ActionResult;
  setAwardForSubmission: (eventId: string, submissionId: string, label: string) => ActionResult;
  publishEventResults: (eventId: string) => ActionResult;
  postAnnouncement: (eventId: string, title: string, body: string, pinned: boolean) => ActionResult;
}

const VerdictContext = createContext<VerdictContextValue | null>(null);

export function VerdictProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<VerdictState>(INITIAL_VERDICT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadPersistedState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    persistState(state);
  }, [state, hydrated]);

  const currentUser = useMemo(() => {
    if (!state.currentUserId) return null;
    return state.users.find((u) => u.id === state.currentUserId) ?? null;
  }, [state.users, state.currentUserId]);

  const selectedEvent = useMemo(() => {
    if (!state.selectedEventId) return null;
    return state.events.find((e) => e.id === state.selectedEventId) ?? null;
  }, [state.events, state.selectedEventId]);

  const currentRole: UserRole | null = useMemo(() => {
    if (!currentUser) return null;
    if (selectedEvent) {
      const match = currentUser.memberships.find((m) => m.eventId === selectedEvent.id);
      if (match) return match.role;
    }
    return currentUser.memberships[0]?.role ?? null;
  }, [currentUser, selectedEvent]);

  const appendAudit = useCallback(
    (
      prev: VerdictState,
      eventId: string,
      action: string,
      detail: string,
      roleOverride?: UserRole | "System"
    ) => {
      const actor =
        prev.users.find((u) => u.id === prev.currentUserId)?.name ?? "System";
      const membershipRole =
        prev.users
          .find((u) => u.id === prev.currentUserId)
          ?.memberships.find((m) => m.eventId === eventId)?.role ?? "System";
      return [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          eventId,
          actor,
          role: roleOverride ?? membershipRole,
          action,
          detail,
          timestamp: new Date().toISOString(),
        },
        ...prev.auditLog,
      ];
    },
    []
  );

  const login = useCallback((email: string, password: string): AuthResult => {
    const cleanEmail = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user || user.password !== password) {
      return { ok: false, error: "Email or password did not match our records." };
    }
    const primaryMembership =
      user.memberships.find((m) => m.eventId === state.selectedEventId) ??
      user.memberships[0];
    setState((prev) => ({
      ...prev,
      currentUserId: user.id,
      selectedEventId: primaryMembership?.eventId ?? prev.selectedEventId,
    }));
    return { ok: true, role: primaryMembership?.role, user };
  }, [state.users, state.selectedEventId]);

  const loginAsDemo = useCallback(
    (userId: string, eventId?: string): AuthResult => {
      const user = state.users.find((u) => u.id === userId);
      if (!user) return { ok: false, error: "Demo account not found." };
      const membership = eventId
        ? user.memberships.find((m) => m.eventId === eventId) ?? user.memberships[0]
        : user.memberships.find((m) => m.eventId === "evt-civic") ?? user.memberships[0];
      setState((prev) => ({
        ...prev,
        currentUserId: user.id,
        selectedEventId: membership?.eventId ?? prev.selectedEventId,
      }));
      return { ok: true, role: membership?.role, user };
    },
    [state.users]
  );

  const registerParticipant = useCallback(
    (name: string, email: string, password: string): AuthResult => {
      const cleanEmail = email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: "An account with this email already exists." };
      }
      const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("");
      const defaultEventId = state.selectedEventId ?? "evt-civic";
      const newUser: UserAccount = {
        id: `user-${Date.now()}`,
        name: name.trim(),
        email: cleanEmail,
        password,
        title: "Participant",
        initials: initials || "PT",
        // Elevated roles are strictly invitation-controlled; public registration creates Participant only.
        memberships: [{ eventId: defaultEventId, role: "participant" }],
      };
      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        currentUserId: newUser.id,
        selectedEventId: defaultEventId,
        events: prev.events.map((e) =>
          e.id === defaultEventId ? { ...e, participantCount: e.participantCount + 1 } : e
        ),
      }));
      return { ok: true, role: "participant", user: newUser };
    },
    [state.users, state.selectedEventId]
  );

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserId: null }));
  }, []);

  const selectEvent = useCallback((eventId: string | null) => {
    setState((prev) => ({ ...prev, selectedEventId: eventId }));
  }, []);

  const joinEventAsParticipant = useCallback((eventId: string): ActionResult => {
    if (!state.currentUserId) return { ok: false, error: "Sign in first to join an event." };
    setState((prev) => ({
      ...prev,
      selectedEventId: eventId,
      users: prev.users.map((u) => {
        if (u.id !== prev.currentUserId) return u;
        if (u.memberships.some((m) => m.eventId === eventId)) return u;
        return {
          ...u,
          memberships: [...u.memberships, { eventId, role: "participant" }],
        };
      }),
    }));
    return { ok: true };
  }, [state.currentUserId]);

  const resetDemoData = useCallback(() => {
    const fresh = resetPersistedState();
    setState(fresh);
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const createTeam = useCallback(
    (eventId: string, name: string, trackId: string): ActionResult => {
      if (!currentUser) return { ok: false, error: "Sign in required." };
      const existing = state.teams.find(
        (t) => t.eventId === eventId && t.members.some((m) => m.userId === currentUser.id)
      );
      if (existing) {
        return { ok: false, error: "You already belong to a team in this event." };
      }
      const newTeam: Team = {
        id: `team-${Date.now()}`,
        eventId,
        name: name.trim(),
        trackId,
        leaderId: currentUser.id,
        inviteCode: generateInviteCode("VRD"),
        status: "Active",
        createdAt: new Date().toISOString(),
        members: [
          {
            userId: currentUser.id,
            name: currentUser.name,
            email: currentUser.email,
            roleLabel: "Team Lead",
            isLeader: true,
            joinedAt: new Date().toISOString(),
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        teams: [...prev.teams, newTeam],
        auditLog: appendAudit(
          prev,
          eventId,
          "Team created",
          `${currentUser.name} formed team "${newTeam.name}".`,
          "participant"
        ),
      }));
      return { ok: true, id: newTeam.id };
    },
    [currentUser, state.teams, appendAudit]
  );

  const joinTeamByCode = useCallback(
    (eventId: string, inviteCode: string): ActionResult => {
      if (!currentUser) return { ok: false, error: "Sign in required." };
      const clean = inviteCode.trim().toUpperCase();
      const evt = state.events.find((e) => e.id === eventId);
      const existing = state.teams.find(
        (t) => t.eventId === eventId && t.members.some((m) => m.userId === currentUser.id)
      );
      if (existing) {
        return { ok: false, error: "You already belong to a team in this event." };
      }
      const target = state.teams.find(
        (t) => t.eventId === eventId && t.inviteCode.toUpperCase() === clean
      );
      if (!target) {
        return { ok: false, error: "No team matches that invite code for this event." };
      }
      if (evt && target.members.length >= evt.rules.maxTeamSize) {
        return {
          ok: false,
          error: `Team "${target.name}" is already at maximum size (${evt.rules.maxTeamSize} members).`,
        };
      }
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === target.id
            ? {
                ...t,
                members: [
                  ...t.members,
                  {
                    userId: currentUser.id,
                    name: currentUser.name,
                    email: currentUser.email,
                    roleLabel: "Builder",
                    isLeader: false,
                    joinedAt: new Date().toISOString(),
                  },
                ],
              }
            : t
        ),
        auditLog: appendAudit(
          prev,
          eventId,
          "Member joined team",
          `${currentUser.name} joined "${target.name}" via invite code.`,
          "participant"
        ),
      }));
      return { ok: true, id: target.id };
    },
    [currentUser, state.events, state.teams, appendAudit]
  );

  const regenerateInviteCode = useCallback(
    (teamId: string): ActionResult => {
      const target = state.teams.find((t) => t.id === teamId);
      if (!target) return { ok: false, error: "Team not found." };
      const code = generateInviteCode("VRD");
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) => (t.id === teamId ? { ...t, inviteCode: code } : t)),
      }));
      return { ok: true, id: code };
    },
    [state.teams]
  );

  const saveSubmissionDraft = useCallback(
    (teamId: string, eventId: string, draft: Partial<Submission>): ActionResult => {
      const existing = state.submissions.find(
        (s) => s.teamId === teamId && s.eventId === eventId
      );
      if (existing && (existing.status === "Submitted" || existing.status === "Locked")) {
        return { ok: false, error: "This submission is locked and cannot be edited unless reopened." };
      }

      if (existing) {
        setState((prev) => ({
          ...prev,
          submissions: prev.submissions.map((s) =>
            s.id === existing.id
              ? { ...s, ...draft, updatedAt: new Date().toISOString() }
              : s
          ),
        }));
        return { ok: true, id: existing.id };
      }

      const evt = state.events.find((e) => e.id === eventId);
      const count = state.submissions.filter((s) => s.eventId === eventId).length + 1;
      const newSub: Submission = {
        id: `sub-${Date.now()}`,
        docketId: `${evt?.docketCode.slice(0, 4) ?? "VRD"}-${String(count).padStart(3, "0")}`,
        eventId,
        teamId,
        title: draft.title ?? "",
        tagline: draft.tagline ?? "",
        trackId: draft.trackId ?? evt?.tracks[0]?.id ?? "",
        problem: draft.problem ?? "",
        targetUsers: draft.targetUsers ?? "",
        solution: draft.solution ?? "",
        valueProposition: draft.valueProposition ?? "",
        differentiator: draft.differentiator ?? "",
        features: draft.features ?? [],
        techStack: draft.techStack ?? [],
        githubUrl: draft.githubUrl ?? "",
        liveDemoUrl: draft.liveDemoUrl ?? "",
        videoUrl: draft.videoUrl ?? "",
        files: draft.files ?? [],
        preExistingWorkDisclosure: draft.preExistingWorkDisclosure ?? "",
        aiToolsDisclosure: draft.aiToolsDisclosure ?? "",
        status: "Draft",
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        submissions: [...prev.submissions, newSub],
      }));
      return { ok: true, id: newSub.id };
    },
    [state.submissions, state.events]
  );

  const submitFinalSubmission = useCallback(
    (submissionId: string): ActionResult => {
      const target = state.submissions.find((s) => s.id === submissionId);
      if (!target) return { ok: false, error: "Submission not found." };
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === submissionId
            ? { ...s, status: "Submitted", submittedAt: now, updatedAt: now }
            : s
        ),
        auditLog: appendAudit(
          prev,
          target.eventId,
          "Submission finalized",
          `"${target.title}" (${target.docketId}) submitted for judging.`,
          "participant"
        ),
        notifications: [
          {
            id: `notif-${Date.now()}`,
            eventId: target.eventId,
            roleTarget: "organizer",
            title: `New submission received`,
            message: `${target.title} (${target.docketId}) is ready for judge assignment.`,
            timestamp: now,
            read: false,
            href: "/organizer/submissions",
          },
          ...prev.notifications,
        ],
      }));
      return { ok: true, id: submissionId };
    },
    [state.submissions, appendAudit]
  );

  const declareConflict = useCallback(
    (judgeId: string, submissionId: string, reason: string): ActionResult => {
      const sub = state.submissions.find((s) => s.id === submissionId);
      if (!sub) return { ok: false, error: "Project not found." };
      setState((prev) => ({
        ...prev,
        judges: prev.judges.map((j) =>
          j.id === judgeId
            ? {
                ...j,
                declaredConflictSubmissionIds: Array.from(
                  new Set([...j.declaredConflictSubmissionIds, submissionId])
                ),
                conflictNotes: { ...j.conflictNotes, [submissionId]: reason },
              }
            : j
        ),
        assignments: prev.assignments.map((a) =>
          a.judgeId === judgeId && a.submissionId === submissionId
            ? { ...a, conflictState: "Declared", conflictReason: reason }
            : a
        ),
        auditLog: appendAudit(
          prev,
          sub.eventId,
          "Conflict declared",
          `Judge declared conflict on "${sub.title}": ${reason}`,
          "judge"
        ),
      }));
      return { ok: true };
    },
    [state.submissions, appendAudit]
  );

  const saveEvaluationDraft = useCallback(
    (
      assignmentId: string,
      scores: Record<string, number>,
      comments: Record<string, string>,
      overallSummary?: string
    ): ActionResult => {
      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!assignment) return { ok: false, error: "Assignment not found." };
      const existing = state.evaluations.find((e) => e.assignmentId === assignmentId);
      if (existing && existing.status === "Submitted") {
        return { ok: false, error: "This evaluation is already submitted and locked." };
      }
      const now = new Date().toISOString();
      if (existing) {
        setState((prev) => ({
          ...prev,
          evaluations: prev.evaluations.map((e) =>
            e.id === existing.id
              ? {
                  ...e,
                  scoresByCriterion: scores,
                  commentsByCriterion: comments,
                  overallSummary,
                  status: "In Progress",
                  updatedAt: now,
                }
              : e
          ),
          assignments: prev.assignments.map((a) =>
            a.id === assignmentId ? { ...a, status: "In Progress" } : a
          ),
        }));
      } else {
        const newEval: Evaluation = {
          id: `eval-${Date.now()}`,
          assignmentId,
          eventId: assignment.eventId,
          judgeId: assignment.judgeId,
          submissionId: assignment.submissionId,
          scoresByCriterion: scores,
          commentsByCriterion: comments,
          overallSummary,
          status: "In Progress",
          updatedAt: now,
        };
        setState((prev) => ({
          ...prev,
          evaluations: [...prev.evaluations, newEval],
          assignments: prev.assignments.map((a) =>
            a.id === assignmentId ? { ...a, status: "In Progress" } : a
          ),
        }));
      }
      return { ok: true };
    },
    [state.assignments, state.evaluations]
  );

  const submitEvaluation = useCallback(
    (
      assignmentId: string,
      scores: Record<string, number>,
      comments: Record<string, string>,
      overallSummary?: string
    ): ActionResult => {
      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!assignment) return { ok: false, error: "Assignment not found." };
      const sub = state.submissions.find((s) => s.id === assignment.submissionId);
      const existing = state.evaluations.find((e) => e.assignmentId === assignmentId);
      const now = new Date().toISOString();

      if (existing) {
        const updatedRevisions =
          existing.status === "Revision Requested"
            ? [
                ...(existing.revisions ?? []),
                {
                  id: `rev-${Date.now()}`,
                  timestamp: now,
                  actor: currentUser?.name ?? "Judge",
                  reason: "Submitted authorized revision",
                  previousScores: existing.scoresByCriterion,
                  previousComments: existing.commentsByCriterion,
                },
              ]
            : existing.revisions;

        setState((prev) => ({
          ...prev,
          evaluations: prev.evaluations.map((e) =>
            e.id === existing.id
              ? {
                  ...e,
                  scoresByCriterion: scores,
                  commentsByCriterion: comments,
                  overallSummary,
                  status: "Submitted",
                  submittedAt: now,
                  updatedAt: now,
                  revisions: updatedRevisions,
                }
              : e
          ),
          assignments: prev.assignments.map((a) =>
            a.id === assignmentId ? { ...a, status: "Submitted" } : a
          ),
          auditLog: appendAudit(
            prev,
            assignment.eventId,
            "Evaluation submitted",
            `Independent evaluation locked for "${sub?.title ?? assignment.submissionId}".`,
            "judge"
          ),
        }));
      } else {
        const newEval: Evaluation = {
          id: `eval-${Date.now()}`,
          assignmentId,
          eventId: assignment.eventId,
          judgeId: assignment.judgeId,
          submissionId: assignment.submissionId,
          scoresByCriterion: scores,
          commentsByCriterion: comments,
          overallSummary,
          status: "Submitted",
          submittedAt: now,
          updatedAt: now,
        };
        setState((prev) => ({
          ...prev,
          evaluations: [...prev.evaluations, newEval],
          assignments: prev.assignments.map((a) =>
            a.id === assignmentId ? { ...a, status: "Submitted" } : a
          ),
          auditLog: appendAudit(
            prev,
            assignment.eventId,
            "Evaluation submitted",
            `Independent evaluation locked for "${sub?.title ?? assignment.submissionId}".`,
            "judge"
          ),
        }));
      }
      return { ok: true };
    },
    [state.assignments, state.submissions, state.evaluations, currentUser, appendAudit]
  );

  const updateEvent = useCallback(
    (eventId: string, patch: Partial<VerdictEvent>, auditSummary?: string): ActionResult => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? { ...e, ...patch } : e)),
        auditLog: auditSummary
          ? appendAudit(prev, eventId, "Event updated", auditSummary, "organizer")
          : prev.auditLog,
      }));
      return { ok: true };
    },
    [appendAudit]
  );

  const updateEventStage = useCallback(
    (eventId: string, stage: EventStage): ActionResult => {
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                status: stage,
                rules:
                  stage === "Review Insights" || stage === "Results Ready" || stage === "Published"
                    ? { ...e.rules, revealEnabled: true }
                    : e.rules,
              }
            : e
        ),
        auditLog: appendAudit(
          prev,
          eventId,
          "Event stage changed",
          `Event stage moved to "${stage}".`,
          "organizer"
        ),
      }));
      return { ok: true };
    },
    [appendAudit]
  );

  const reopenSubmission = useCallback(
    (submissionId: string, reason: string, newDeadline: string): ActionResult => {
      const target = state.submissions.find((s) => s.id === submissionId);
      if (!target) return { ok: false, error: "Submission not found." };
      if (!reason.trim()) return { ok: false, error: "A recorded reason is required to reopen a submission." };
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === submissionId
            ? {
                ...s,
                status: "Reopened",
                reopenedReason: reason.trim(),
                reopenedDeadline: newDeadline,
                updatedAt: new Date().toISOString(),
              }
            : s
        ),
        auditLog: appendAudit(
          prev,
          target.eventId,
          "Submission reopened",
          `"${target.title}" reopened until ${newDeadline}. Reason: ${reason.trim()}`,
          "organizer"
        ),
      }));
      return { ok: true };
    },
    [state.submissions, appendAudit]
  );

  const recordSubmissionCorrection = useCallback(
    (submissionId: string, reason: string): ActionResult => {
      const target = state.submissions.find((s) => s.id === submissionId);
      if (!target) return { ok: false, error: "Submission not found." };
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === submissionId
            ? {
                ...s,
                correctionLog: [
                  ...(s.correctionLog ?? []),
                  {
                    id: `corr-${Date.now()}`,
                    actor: currentUser?.name ?? "Organizer",
                    reason: reason.trim(),
                    timestamp: now,
                  },
                ],
              }
            : s
        ),
        auditLog: appendAudit(
          prev,
          target.eventId,
          "Administrative note recorded",
          `Correction note logged for "${target.title}": ${reason.trim()}`,
          "organizer"
        ),
      }));
      return { ok: true };
    },
    [state.submissions, currentUser, appendAudit]
  );

  const inviteJudge = useCallback(
    (
      eventId: string,
      payload: { name: string; email: string; title: string; organization: string; expertise: string[] }
    ): ActionResult => {
      const exists = state.judges.some(
        (j) => j.eventId === eventId && j.email.toLowerCase() === payload.email.trim().toLowerCase()
      );
      if (exists) {
        return { ok: false, error: "This judge email is already listed for this event." };
      }
      const newJudge: JudgeProfile = {
        id: `judge-${Date.now()}`,
        eventId,
        name: payload.name.trim(),
        email: payload.email.trim(),
        title: payload.title.trim(),
        organization: payload.organization.trim(),
        expertise: payload.expertise,
        roleStatus: "Invited",
        declaredConflictSubmissionIds: [],
      };
      setState((prev) => ({
        ...prev,
        judges: [...prev.judges, newJudge],
        auditLog: appendAudit(
          prev,
          eventId,
          "Judge invited",
          `Invited ${newJudge.name} (${newJudge.email}) to Review Chamber.`,
          "organizer"
        ),
      }));
      return { ok: true, id: newJudge.id };
    },
    [state.judges, appendAudit]
  );

  const saveProjectAssignments = useCallback(
    (eventId: string, submissionId: string, judgeIds: string[]): ActionResult => {
      const uniqueIds = Array.from(new Set(judgeIds));
      const sub = state.submissions.find((s) => s.id === submissionId);
      // Prevent assigning judges with declared conflict
      for (const jId of uniqueIds) {
        const judge = state.judges.find((j) => j.id === jId && j.eventId === eventId);
        if (judge?.declaredConflictSubmissionIds.includes(submissionId)) {
          return {
            ok: false,
            error: `Cannot assign ${judge.name}: declared conflict exists for this project.`,
          };
        }
      }

      setState((prev) => {
        const existingForSub = prev.assignments.filter(
          (a) => a.eventId === eventId && a.submissionId === submissionId
        );
        const retained = existingForSub.filter(
          (a) => uniqueIds.includes(a.judgeId) || a.status === "Submitted"
        );
        const retainedIds = new Set(retained.map((r) => r.judgeId));
        const additions = uniqueIds
          .filter((jId) => !retainedIds.has(jId))
          .map((jId) => ({
            id: `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            eventId,
            judgeId: jId,
            submissionId,
            assignedAt: new Date().toISOString(),
            status: "Not Started" as const,
            conflictState: "None" as const,
          }));
        const others = prev.assignments.filter(
          (a) => !(a.eventId === eventId && a.submissionId === submissionId)
        );
        return {
          ...prev,
          assignments: [...others, ...retained, ...additions],
          auditLog: appendAudit(
            prev,
            eventId,
            "Assignments updated",
            `Updated judge panel for "${sub?.title ?? submissionId}" (${retained.length + additions.length} active).`,
            "organizer"
          ),
        };
      });
      return { ok: true };
    },
    [state.submissions, state.judges, appendAudit]
  );

  const saveEventRubric = useCallback(
    (eventId: string, criteria: RubricCriterion[], exceptionReason?: string): ActionResult => {
      const total = calculateRubricTotalWeight(criteria);
      if (Math.abs(total - 100) > 0.01) {
        return {
          ok: false,
          error: `Rubric weights must total exactly 100% (currently ${total}%).`,
        };
      }
      const ordered = criteria.map((c, idx) => ({ ...c, eventId, order: idx + 1 }));
      setState((prev) => ({
        ...prev,
        rubric: [...prev.rubric.filter((r) => r.eventId !== eventId), ...ordered],
        auditLog: appendAudit(
          prev,
          eventId,
          exceptionReason ? "Rubric updated (exception)" : "Rubric saved",
          exceptionReason
            ? `${ordered.length} criteria updated during active cycle. Reason: ${exceptionReason}`
            : `${ordered.length} criteria saved totaling 100%.`,
          "organizer"
        ),
      }));
      return { ok: true };
    },
    [appendAudit]
  );

  const authorizeEvaluationRevision = useCallback(
    (evaluationId: string, reason: string): ActionResult => {
      const ev = state.evaluations.find((e) => e.id === evaluationId);
      if (!ev) return { ok: false, error: "Evaluation not found." };
      setState((prev) => ({
        ...prev,
        evaluations: prev.evaluations.map((e) =>
          e.id === evaluationId ? { ...e, status: "Revision Requested" } : e
        ),
        assignments: prev.assignments.map((a) =>
          a.id === ev.assignmentId ? { ...a, status: "Revision Requested" } : a
        ),
        auditLog: appendAudit(
          prev,
          ev.eventId,
          "Revision authorized",
          `Evaluation ${evaluationId} unlocked for revision. Reason: ${reason}`,
          "organizer"
        ),
      }));
      return { ok: true };
    },
    [state.evaluations, appendAudit]
  );

  const addInsightNote = useCallback(
    (eventId: string, submissionId: string, note: string): ActionResult => {
      if (!note.trim()) return { ok: false, error: "Enter a discussion note first." };
      setState((prev) => ({
        ...prev,
        insightNotes: [
          {
            id: `note-${Date.now()}`,
            eventId,
            submissionId,
            authorName: currentUser?.name ?? "Organizer",
            note: note.trim(),
            createdAt: new Date().toISOString(),
          },
          ...prev.insightNotes,
        ],
      }));
      return { ok: true };
    },
    [currentUser]
  );

  const recordTieDecision = useCallback(
    (eventId: string, submissionIds: string[], resolution: string): ActionResult => {
      if (!resolution.trim()) return { ok: false, error: "Describe the panel's tie-break decision." };
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        tieDecisions: [
          {
            id: `tie-${Date.now()}`,
            eventId,
            submissionIds,
            resolution: resolution.trim(),
            decidedBy: currentUser?.name ?? "Organizer",
            decidedAt: now,
          },
          ...prev.tieDecisions,
        ],
        auditLog: appendAudit(
          prev,
          eventId,
          "Tie decision recorded",
          `Panel decision recorded: ${resolution.trim()}`,
          "organizer"
        ),
      }));
      return { ok: true };
    },
    [currentUser, appendAudit]
  );

  const setAwardForSubmission = useCallback(
    (eventId: string, submissionId: string, label: string): ActionResult => {
      setState((prev) => {
        const filtered = prev.awards.filter(
          (a) => !(a.eventId === eventId && a.submissionId === submissionId)
        );
        if (!label.trim()) return { ...prev, awards: filtered };
        return {
          ...prev,
          awards: [
            ...filtered,
            { id: `aw-${Date.now()}`, eventId, submissionId, label: label.trim() },
          ],
        };
      });
      return { ok: true };
    },
    []
  );

  const publishEventResults = useCallback(
    (eventId: string): ActionResult => {
      const evt = state.events.find((e) => e.id === eventId);
      if (!evt) return { ok: false, error: "Event not found." };
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                status: "Published",
                publishedAt: now,
                publishedBy: currentUser?.name ?? "Organizer",
                rules: { ...e.rules, revealEnabled: true },
              }
            : e
        ),
        auditLog: appendAudit(
          prev,
          eventId,
          "Results published",
          `Approved leaderboard published to /events/${evt.slug}/results by ${currentUser?.name ?? "Organizer"}.`,
          "organizer"
        ),
        notifications: [
          {
            id: `notif-pub-${Date.now()}`,
            eventId,
            roleTarget: "all",
            title: `Results published — ${evt.name}`,
            message: "The approved Hall of Champions leaderboard is now live.",
            timestamp: now,
            read: false,
            href: `/events/${evt.slug}/results`,
          },
          ...prev.notifications,
        ],
      }));
      return { ok: true };
    },
    [state.events, currentUser, appendAudit]
  );

  const postAnnouncement = useCallback(
    (eventId: string, title: string, body: string, pinned: boolean): ActionResult => {
      const ann: Announcement = {
        id: `ann-${Date.now()}`,
        eventId,
        title: title.trim(),
        body: body.trim(),
        pinned,
        createdAt: new Date().toISOString(),
        author: currentUser?.name ?? "Organizer",
      };
      setState((prev) => ({
        ...prev,
        announcements: [ann, ...prev.announcements],
      }));
      return { ok: true };
    },
    [currentUser]
  );

  const value: VerdictContextValue = {
    state,
    hydrated,
    currentUser,
    selectedEvent,
    currentRole,
    login,
    loginAsDemo,
    registerParticipant,
    logout,
    selectEvent,
    joinEventAsParticipant,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
    createTeam,
    joinTeamByCode,
    regenerateInviteCode,
    saveSubmissionDraft,
    submitFinalSubmission,
    declareConflict,
    saveEvaluationDraft,
    submitEvaluation,
    updateEvent,
    updateEventStage,
    reopenSubmission,
    recordSubmissionCorrection,
    inviteJudge,
    saveProjectAssignments,
    saveEventRubric,
    authorizeEvaluationRevision,
    addInsightNote,
    recordTieDecision,
    setAwardForSubmission,
    publishEventResults,
    postAnnouncement,
  };

  return <VerdictContext.Provider value={value}>{children}</VerdictContext.Provider>;
}

export function useVerdict() {
  const ctx = useContext(VerdictContext);
  if (!ctx) throw new Error("useVerdict must be used within VerdictProvider");
  return ctx;
}
