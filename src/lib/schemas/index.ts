import { z } from "zod";
import { isValidIanaTimezone } from "@/lib/schedule";

const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid http(s) URL." }
  );

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), {
    message: "Include at least one letter and one number.",
  });

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: passwordSchema,
  acceptTerms: z.literal(true, {
    error: "You must accept the event participation rules to register.",
  }),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  password: passwordSchema,
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters.").max(80),
  trackId: z.string().uuid("Select a valid track."),
});

export const joinByCodeSchema = z.object({
  code: z.string().trim().min(6, "Enter a valid join code.").max(40),
});

export const teamInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid teammate email address."),
});

export const rotateJoinCodeSchema = z.object({
  expiresInHours: z.number().int().min(1).max(24 * 30).default(72),
  maxUses: z.number().int().min(1).max(20).optional(),
});

export const submissionDraftSchema = z.object({
  title: z.string().trim().max(140).optional(),
  tagline: z.string().trim().max(280).optional(),
  trackId: z.string().uuid().optional().or(z.literal("")),
  problem: z.string().trim().max(4000).optional(),
  targetUsers: z.string().trim().max(1000).optional(),
  solution: z.string().trim().max(4000).optional(),
  valueProposition: z.string().trim().max(2000).optional(),
  differentiator: z.string().trim().max(3000).optional(),
  features: z.array(z.string().trim().max(300)).max(30).optional(),
  techStack: z.array(z.string().trim().max(80)).max(40).optional(),
  githubUrl: httpUrlSchema.optional(),
  liveDemoUrl: httpUrlSchema.optional(),
  videoUrl: httpUrlSchema.optional(),
  preExistingWorkDisclosure: z.string().trim().max(3000).optional(),
  aiToolsDisclosure: z.string().trim().max(3000).optional(),
});

export const submissionFinalizeSchema = z.object({
  title: z.string().trim().min(3, "Project title must be at least 3 characters.").max(140),
  tagline: z.string().trim().min(10, "Write a concise tagline (at least 10 characters).").max(280),
  trackId: z.string().uuid("Select an event track."),
  problem: z.string().trim().min(25, "Describe the problem clearly (at least 25 characters).").max(4000),
  targetUsers: z.string().trim().min(2, "Identify who experiences this problem.").max(1000),
  solution: z.string().trim().min(25, "Explain your proposed solution (at least 25 characters).").max(4000),
  valueProposition: z.string().trim().min(5, "State why this solution matters.").max(2000),
  differentiator: z.string().trim().min(20, "Describe what makes your approach different.").max(3000),
  features: z.array(z.string().trim().min(1).max(300)).min(1, "List at least one key feature."),
  techStack: z.array(z.string().trim().min(1).max(80)).min(1, "Add at least one technology used."),
  githubUrl: z
    .string()
    .trim()
    .min(1, "Repository URL is required.")
    .refine(
      (v) => {
        try {
          const u = new URL(v);
          return u.protocol === "https:" || u.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Enter a valid http(s) repository URL." }
    ),
  liveDemoUrl: httpUrlSchema.optional().default(""),
  videoUrl: httpUrlSchema.optional().default(""),
  preExistingWorkDisclosure: z
    .string()
    .trim()
    .min(1, "Provide a pre-existing work disclosure (write 'None' if unused)."),
  aiToolsDisclosure: z
    .string()
    .trim()
    .min(1, "Provide an AI tools disclosure (write 'None' if unused)."),
});

export const SAFE_UPLOAD_MIME_ALLOWLIST = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const UNSAFE_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "sh", "ps1", "js", "mjs", "cjs", "ts",
  "html", "htm", "xhtml", "svg", "xml", "php", "py", "rb", "jar",
  "msi", "dll", "scr", "com", "vbs", "hta", "apk", "dmg",
]);

export const requestUploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  mimeType: z.enum(SAFE_UPLOAD_MIME_ALLOWLIST, {
    error: "Only PDF, PNG, JPEG, and WEBP files are permitted. Executables, HTML, and raw SVG are rejected.",
  }),
  sizeBytes: z.number().int().positive().max(25 * 1024 * 1024, "File exceeds 25 MB maximum."),
  category: z.enum(["presentation", "screenshot", "diagram", "other"]).default("other"),
});

export const scheduleUpdateSchema = z
  .object({
    ianaTimezone: z
      .string()
      .trim()
      .refine((tz) => isValidIanaTimezone(tz), { message: "Must be a valid IANA timezone (e.g. America/Chicago, Asia/Kolkata, UTC)." })
      .optional(),
    registrationOpensAt: z.string().datetime({ offset: true }).optional(),
    registrationClosesAt: z.string().datetime({ offset: true }).optional(),
    teamFormationClosesAt: z.string().datetime({ offset: true }).optional(),
    eventStartsAt: z.string().datetime({ offset: true }).optional(),
    eventEndsAt: z.string().datetime({ offset: true }).optional(),
    submissionOpensAt: z.string().datetime({ offset: true }).optional(),
    submissionClosesAt: z.string().datetime({ offset: true }).optional(),
    judgingStartsAt: z.string().datetime({ offset: true }).optional(),
    judgingClosesAt: z.string().datetime({ offset: true }).optional(),
    resultsAnnouncementAt: z.string().datetime({ offset: true }).optional(),
  })
  .refine(
    (s) => {
      if (s.registrationOpensAt && s.registrationClosesAt) {
        return new Date(s.registrationOpensAt) < new Date(s.registrationClosesAt);
      }
      return true;
    },
    { message: "Registration open time must be before registration close time." }
  )
  .refine(
    (s) => {
      if (s.submissionOpensAt && s.submissionClosesAt) {
        return new Date(s.submissionOpensAt) < new Date(s.submissionClosesAt);
      }
      return true;
    },
    { message: "Submission open time must be before submission deadline." }
  )
  .refine(
    (s) => {
      if (s.judgingStartsAt && s.judgingClosesAt) {
        return new Date(s.judgingStartsAt) < new Date(s.judgingClosesAt);
      }
      return true;
    },
    { message: "Judging start must be before judging deadline." }
  );

export const eventSetupSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  tagline: z.string().trim().min(5).max(280).optional(),
  description: z.string().trim().max(4000).optional(),
  location: z.string().trim().max(160).optional(),
  contactEmail: z.string().trim().email().or(z.literal("")).optional(),
  status: z
    .enum([
      "Draft",
      "Registration Open",
      "Submission Open",
      "Submission Locked",
      "Judging",
      "Review Insights",
      "Results Ready",
      "Published",
      "Archived",
    ])
    .optional(),
  rules: z
    .object({
      eligibility: z.string().trim().max(1000).optional(),
      soloAllowed: z.boolean().optional(),
      minTeamSize: z.number().int().min(1).max(20).optional(),
      maxTeamSize: z.number().int().min(1).max(20).optional(),
      acceptedMimeTypes: z.array(z.enum(SAFE_UPLOAD_MIME_ALLOWLIST)).min(1).max(4).optional(),
      maxUploadSizeMb: z.number().int().min(1).max(25).optional(),
      latePolicy: z.string().trim().max(1000).optional(),
      judgesRequiredPerProject: z.number().int().min(1).max(10).optional(),
      scoreScaleMax: z.number().int().min(5).max(100).optional(),
      publicShowCriterionAverages: z.boolean().optional(),
      publicShowApprovedFeedback: z.boolean().optional(),
      publicShowLinks: z.boolean().optional(),
    })
    .optional(),
});

export const eventTracksSchema = z.object({
  tracks: z.array(z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000),
    instructions: z.string().trim().max(2000).nullable().optional(),
    position: z.number().int().min(1).max(20),
  })).min(1).max(20),
}).refine(
  (payload) => new Set(payload.tracks.map((track) => track.name.toLowerCase())).size === payload.tracks.length,
  { message: "Track names must be unique within an event." }
);
export const reopenSubmissionSchema = z.object({
  reason: z.string().trim().min(5, "A recorded reason is required.").max(1000),
  newDeadlineAt: z.string().datetime({ offset: true }),
});

export const inviteEventRoleSchema = z.object({
  email: z.string().trim().email(),
  role: z.enum(["judge", "organizer"]),
  name: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().max(140).optional(),
  organization: z.string().trim().max(140).optional(),
  expertise: z.array(z.string().trim().max(60)).max(20).optional(),
});

export const updateAssignmentsSchema = z.object({
  judgeIds: z.array(z.string().uuid()).max(20),
});

export const declareConflictSchema = z.object({
  reason: z.string().trim().min(10, "Provide a clear conflict-of-interest reason.").max(1000),
});

export const extendAssignmentSchema = z.object({
  newDeadlineAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(5, "A recorded reason is required.").max(1000),
});

export const rubricCriterionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(600),
  weight: z.number().positive().max(100),
  maxScore: z.number().int().min(1).max(100),
  requiredComment: z.boolean().default(true),
});

export const saveRubricVersionSchema = z
  .object({
    criteria: z.array(rubricCriterionSchema).min(1, "Add at least one criterion.").max(20),
  })
  .refine(
    (data) => {
      const sum = Math.round(data.criteria.reduce((acc, c) => acc + c.weight, 0) * 100) / 100;
      return Math.abs(sum - 100) < 0.01;
    },
    { message: "Rubric weights must total exactly 100%." }
  );

export const saveEvaluationSchema = z.object({
  scoresByCriterion: z.record(z.string(), z.number().finite()),
  commentsByCriterion: z.record(z.string(), z.string().max(4000)),
  overallSummary: z.string().trim().max(4000).optional(),
});

export const authorizeRevisionSchema = z.object({
  reason: z.string().trim().min(5, "Provide a recorded reason for authorizing this revision.").max(1000),
});

export const initiateTieBreakSchema = z.object({
  submissionIds: z.array(z.string().uuid()).min(2, "Select at least two tied submissions."),
  judgeIds: z.array(z.string().uuid()).min(1, "Assign at least one judge to the tie-break panel."),
  reason: z.string().trim().max(1000).optional(),
});

export const submitTieBreakScoreSchema = z.object({
  submissionId: z.string().uuid(),
  score: z.number().finite().min(0).max(100),
  comment: z.string().trim().min(5, "Provide brief justification for your tie-break score.").max(2000),
});

export const completeTieBreakSchema = z.object({
  outcomeSummary: z.string().trim().min(5, "Record the tie-break outcome summary.").max(1500),
});

export const evaluationExceptionSchema = z.object({
  submissionId: z.string().uuid(),
  reason: z.string().trim().min(5, "Provide a recorded reason for this evaluation exception.").max(1000),
});

export const awardSchema = z.object({
  submissionId: z.string().uuid(),
  label: z.string().trim().max(120),
});

export const startResultCorrectionSchema = z.object({
  reason: z.string().trim().min(5, "Provide a mandatory reason to temporarily unpublish and start a correction.").max(1000),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(3000),
  pinned: z.boolean().default(false),
});

export const insightNoteSchema = z.object({
  submissionId: z.string().uuid(),
  note: z.string().trim().min(3).max(2000),
});
