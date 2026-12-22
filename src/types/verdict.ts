export type UserRole = "participant" | "judge" | "organizer";

export type EventStage =
  | "Draft"
  | "Registration Open"
  | "Submission Open"
  | "Submission Locked"
  | "Judging"
  | "Review Insights"
  | "Results Ready"
  | "Published"
  | "Archived";

export type SubmissionStatus =
  | "Not Started"
  | "Draft"
  | "Submitted"
  | "Locked"
  | "Reopened";

export type EvaluationStatus =
  | "Not Started"
  | "In Progress"
  | "Submitted"
  | "Revision Requested";

export interface Track {
  id: string;
  name: string;
  description: string;
  instructions?: string;
}

export interface ScheduleItem {
  id: string;
  phase: string;
  title: string;
  dateTime: string;
  description: string;
}

export interface PrizeItem {
  id: string;
  rank: string;
  title: string;
  amount: string;
  notes?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface EventRules {
  eligibility: string;
  soloAllowed: boolean;
  minTeamSize: number;
  maxTeamSize: number;
  requiredFields: string[];
  acceptedFileTypes: string[];
  maxUploadSizeMb: number;
  latePolicy: string;
  judgesRequiredPerProject: number;
  scoreScaleMax: number;
  tieBreakOrder: string[];
  publicShowCriterionAverages: boolean;
  publicShowApprovedFeedback: boolean;
  publicShowLinks: boolean;
  revealEnabled: boolean;
}

export interface VerdictEvent {
  id: string;
  slug: string;
  docketCode: string;
  name: string;
  tagline: string;
  description: string;
  organizerOrg: string;
  location: string;
  format: "Online" | "Hybrid" | "In-Person";
  status: EventStage;
  featured: boolean;
  timezone: string;
  contactEmail: string;
  dates: {
    registrationOpens: string;
    registrationCloses: string;
    eventStart: string;
    eventEnd: string;
    submissionDeadline: string;
    judgingDeadline: string;
    resultsTarget: string;
  };
  tracks: Track[];
  schedule: ScheduleItem[];
  prizes: PrizeItem[];
  faqs: FaqItem[];
  rules: EventRules;
  publishedAt?: string;
  publishedBy?: string;
  participantCount: number;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  title?: string;
  organization?: string;
  initials: string;
  memberships: {
    eventId: string;
    role: UserRole;
  }[];
  /** Only used for mock login demo convenience */
  isDemoAccount?: boolean;
}

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  roleLabel: string;
  isLeader: boolean;
  joinedAt: string;
}

export interface Team {
  id: string;
  eventId: string;
  name: string;
  trackId: string;
  leaderId: string;
  members: TeamMember[];
  inviteCode: string;
  status: "Active" | "Incomplete" | "Disqualified" | "Withdrawn";
  createdAt: string;
}

export interface SubmissionFile {
  id: string;
  name: string;
  category: "presentation" | "screenshot" | "diagram" | "other";
  sizeKb: number;
  mimeType: string;
  uploadedAt: string;
  status: "uploaded" | "pending" | "failed";
}

export interface Submission {
  id: string;
  docketId: string;
  eventId: string;
  teamId: string;
  title: string;
  tagline: string;
  trackId: string;
  problem: string;
  targetUsers: string;
  solution: string;
  valueProposition: string;
  differentiator: string;
  features: string[];
  techStack: string[];
  githubUrl: string;
  liveDemoUrl: string;
  videoUrl: string;
  files: SubmissionFile[];
  preExistingWorkDisclosure: string;
  aiToolsDisclosure: string;
  status: SubmissionStatus;
  submittedAt?: string;
  updatedAt: string;
  reopenedReason?: string;
  reopenedDeadline?: string;
  correctionLog?: {
    id: string;
    actor: string;
    reason: string;
    timestamp: string;
  }[];
}

export interface JudgeProfile {
  id: string;
  eventId: string;
  name: string;
  email: string;
  title: string;
  organization: string;
  expertise: string[];
  roleStatus: "Active" | "Invited" | "Inactive";
  declaredConflictSubmissionIds: string[];
  conflictNotes?: Record<string, string>;
}

export interface JudgeAssignment {
  id: string;
  eventId: string;
  judgeId: string;
  submissionId: string;
  assignedAt: string;
  status: EvaluationStatus;
  conflictState: "None" | "Declared" | "Resolved";
  conflictReason?: string;
}

export interface RubricCriterion {
  id: string;
  eventId: string;
  order: number;
  name: string;
  description: string;
  weight: number;
  maxScore: number;
  requiredComment: boolean;
}

export interface EvaluationRevision {
  id: string;
  timestamp: string;
  actor: string;
  reason: string;
  previousScores: Record<string, number>;
  previousComments: Record<string, string>;
}

export interface Evaluation {
  id: string;
  assignmentId: string;
  eventId: string;
  judgeId: string;
  submissionId: string;
  scoresByCriterion: Record<string, number>;
  commentsByCriterion: Record<string, string>;
  overallSummary?: string;
  status: EvaluationStatus;
  submittedAt?: string;
  updatedAt: string;
  revisions?: EvaluationRevision[];
}

export interface InsightNote {
  id: string;
  eventId: string;
  submissionId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface TieDecision {
  id: string;
  eventId: string;
  submissionIds: string[];
  resolution: string;
  decidedBy: string;
  decidedAt: string;
}

export interface AwardAssignment {
  id: string;
  eventId: string;
  submissionId: string;
  label: string;
}

export interface PublishedResult {
  submissionId: string;
  rank: number;
  finalScore: number;
  exactScore: number;
  criterionAverages: Record<string, number>;
  awards: string[];
  isTied: boolean;
  publishedAt?: string;
}

export interface Announcement {
  id: string;
  eventId: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: string;
  author: string;
}

export interface AuditLogEntry {
  id: string;
  eventId: string;
  actor: string;
  role: UserRole | "System";
  action: string;
  detail: string;
  timestamp: string;
}

export interface NotificationItem {
  id: string;
  eventId?: string;
  roleTarget: UserRole | "all";
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  href?: string;
}

export interface VerdictState {
  events: VerdictEvent[];
  users: UserAccount[];
  teams: Team[];
  submissions: Submission[];
  judges: JudgeProfile[];
  assignments: JudgeAssignment[];
  rubric: RubricCriterion[];
  evaluations: Evaluation[];
  insightNotes: InsightNote[];
  tieDecisions: TieDecision[];
  awards: AwardAssignment[];
  announcements: Announcement[];
  auditLog: AuditLogEntry[];
  notifications: NotificationItem[];
  currentUserId: string | null;
  selectedEventId: string | null;
}

export type RouteArea = "public" | "auth" | "participant" | "judge" | "organizer";
