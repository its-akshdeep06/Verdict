import type { EventSummary } from "@/context/VerdictContext";
import type { eventsApi } from "@/services/verdictService";

type PublishedResultsData = Extract<
  Awaited<ReturnType<typeof eventsApi.getPublishedResults>>,
  { ok: true }
>["data"];

export interface ShowcaseEventDetail {
  id: string;
  slug: string;
  docketCode: string;
  name: string;
  tagline: string;
  description: string;
  organizerOrg: string;
  location: string;
  format: "Online" | "Hybrid" | "In-Person";
  status: string;
  timezone: string;
  dates: { eventStart: string | null; submissionDeadline: string | null };
  tracks: Array<{
    id: string;
    name: string;
    description: string;
    instructions: string | null;
  }>;
  schedule: Array<{
    id: string;
    phase: string;
    title: string;
    dateTime: string;
    description: string;
  }>;
  prizes: Array<{
    id: string;
    rank: string;
    title: string;
    amount: string;
    notes: string | null;
  }>;
  faqs: Array<{ id: string; question: string; answer: string }>;
  rules: {
    eligibility: string;
    soloAllowed: boolean;
    minTeamSize: number;
    maxTeamSize: number;
    judgesRequiredPerProject: number;
    scoreScaleMax: number;
    latePolicy: string;
    acceptedFileTypes: string[];
    maxUploadSizeMb: number;
  };
}

export const SHOWCASE_EVENTS: EventSummary[] = [
  {
    id: "showcase-shinobi-tales",
    slug: "shinobi-tales-1",
    docketCode: "VDT-101",
    name: "Shinobi Tales 1.0",
    tagline:
      "A four-day product and engineering buildathon hosted by Coding Ninjas 10X.",
    description:
      "Shinobi Tales 1.0 brings student teams together to design, build, and ship functional software across developer platforms, creative tools, and community archives. Every submission is evaluated independently against published criteria before final standings open.",
    organizerOrg: "Coding Ninjas 10X",
    location: "New Delhi, IN",
    format: "Hybrid",
    status: "Submission Open",
    featured: true,
    timezone: "Asia/Kolkata",
    eventStart: "2026-12-22T09:00:00.000Z",
    tracks: [
      { id: "st-archives", name: "Community Archives" },
      { id: "st-judging", name: "Judging Systems" },
      { id: "st-devtools", name: "Developer Tools" },
    ],
  },
  {
    id: "showcase-civic-sprint",
    slug: "civic-systems-sprint",
    docketCode: "VDT-102",
    name: "Civic Systems Sprint",
    tagline:
      "Open-source transit, flood response, and public data reliability projects.",
    description:
      "Engineers, designers, and urban researchers spend 48 hours building durable utilities for municipal agencies and local communities. Judges review working demos, offline behavior, and deployment clarity without seeing peer scores until reveal.",
    organizerOrg: "Commons Lab",
    location: "Bengaluru, IN",
    format: "In-Person",
    status: "Judging",
    featured: true,
    timezone: "Asia/Kolkata",
    eventStart: "2026-12-20T09:30:00.000Z",
    tracks: [
      { id: "cs-transit", name: "Transit" },
      { id: "cs-resilience", name: "Field Resilience" },
    ],
  },
  {
    id: "showcase-open-tooling",
    slug: "open-tooling-buildathon",
    docketCode: "VDT-103",
    name: "Open Tooling Buildathon",
    tagline:
      "Ship lightweight CLI utilities, browser extensions, and testing frameworks.",
    description:
      "A focused weekend hackathon rewarding fast, well-documented developer software with clear installation instructions, real benchmarks, and zero bloat. Solo builders and teams up to three are welcome.",
    organizerOrg: "Northstar Dev Collective",
    location: "Online",
    format: "Online",
    status: "Registration Open",
    featured: false,
    timezone: "UTC",
    eventStart: "2027-01-09T10:00:00.000Z",
    tracks: [
      { id: "ot-cli", name: "CLI & Local Tools" },
      { id: "ot-ext", name: "Browser Extensions" },
    ],
  },
  {
    id: "showcase-campus-a11y",
    slug: "campus-accessibility-jam",
    docketCode: "VDT-104",
    name: "Campus Accessibility Jam",
    tagline:
      "Assistive interfaces, keyboard-first web apps, and inclusive navigation tools.",
    description:
      "Student builders partnered with accessibility advocates to prototype practical tools for lecture halls, labs, and campus transit. Judging closed with all reviewer reasoning examined side by side before publication.",
    organizerOrg: "University Design Guild",
    location: "Pune, IN",
    format: "Hybrid",
    status: "Published",
    featured: true,
    timezone: "Asia/Kolkata",
    eventStart: "2026-11-14T09:00:00.000Z",
    tracks: [
      { id: "ca-nav", name: "Wayfinding" },
      { id: "ca-study", name: "Learning Aids" },
    ],
  },
];

const DETAILS_BY_SLUG: Record<string, ShowcaseEventDetail> = {
  "shinobi-tales-1": {
    id: "showcase-shinobi-tales",
    slug: "shinobi-tales-1",
    docketCode: "VDT-101",
    name: "Shinobi Tales 1.0",
    tagline:
      "A four-day product and engineering buildathon hosted by Coding Ninjas 10X.",
    description:
      "Shinobi Tales 1.0 brings student teams together to design, build, and ship functional software across developer platforms, creative tools, and community archives. Every submission is evaluated independently against published criteria before final standings open.",
    organizerOrg: "Coding Ninjas 10X",
    location: "New Delhi, IN",
    format: "Hybrid",
    status: "Submission Open",
    timezone: "Asia/Kolkata",
    dates: {
      eventStart: "2026-12-22T09:00:00.000Z",
      submissionDeadline: "2026-12-26T16:30:00.000Z",
    },
    tracks: [
      {
        id: "st-archives",
        name: "Community Archives",
        description:
          "Platforms where builders publish, discuss, and trace software projects over time.",
        instructions: "Include a live demo URL or clear walkthrough video.",
      },
      {
        id: "st-judging",
        name: "Judging Systems",
        description:
          "Structured submission, blind evaluation, and transparent results workflows.",
        instructions: "Document your role boundaries and scoring formula.",
      },
      {
        id: "st-devtools",
        name: "Developer Tools",
        description:
          "Practical utilities, editors, and automation that cut everyday friction.",
        instructions: "Repository must contain local setup steps.",
      },
    ],
    schedule: [
      {
        id: "s1",
        phase: "01",
        title: "Opening & mission release",
        dateTime: "22 Dec, 09:00 IST",
        description: "Teams confirm tracks and review rubric weights.",
      },
      {
        id: "s2",
        phase: "02",
        title: "Submission lock",
        dateTime: "26 Dec, 22:00 IST",
        description: "Final repository links, decks, and disclosures lock.",
      },
      {
        id: "s3",
        phase: "03",
        title: "Blind judging window",
        dateTime: "27 Dec, 10:00 IST",
        description: "Assigned reviewers submit independent rubric evaluations.",
      },
      {
        id: "s4",
        phase: "04",
        title: "Panel review & results",
        dateTime: "28 Dec, 18:00 IST",
        description: "Organizers inspect all perspectives and publish standings.",
      },
    ],
    prizes: [
      {
        id: "p1",
        rank: "01",
        title: "First overall",
        amount: "INR 50,000",
        notes: "Highest weighted score across eligible finalists.",
      },
      {
        id: "p2",
        rank: "02",
        title: "Runner-up",
        amount: "INR 30,000",
        notes: "Second place overall.",
      },
      {
        id: "p3",
        rank: "03",
        title: "Best engineering craft",
        amount: "INR 20,000",
        notes: "Awarded for reliability, clarity, and architecture.",
      },
    ],
    faqs: [
      {
        id: "f1",
        question: "Can judges see other reviewers' scores during judging?",
        answer:
          "No. Scores and written feedback stay hidden from peer judges until the judging window closes and the organizer opens reveal.",
      },
      {
        id: "f2",
        question: "What happens if one judge scores differently from the rest?",
        answer:
          "Verdict never penalizes a divergent score. Every mark and comment is displayed side by side after reveal so the panel can review what each judge noticed.",
      },
    ],
    rules: {
      eligibility: "Open to university students and independent student teams.",
      soloAllowed: true,
      minTeamSize: 1,
      maxTeamSize: 4,
      judgesRequiredPerProject: 3,
      scoreScaleMax: 10,
      latePolicy: "Locked at deadline. Exceptions require an audited organizer note.",
      acceptedFileTypes: ["PDF", "PNG", "JPG"],
      maxUploadSizeMb: 20,
    },
  },
  "civic-systems-sprint": {
    id: "showcase-civic-sprint",
    slug: "civic-systems-sprint",
    docketCode: "VDT-102",
    name: "Civic Systems Sprint",
    tagline:
      "Open-source transit, flood response, and public data reliability projects.",
    description:
      "Engineers, designers, and urban researchers spend 48 hours building durable utilities for municipal agencies and local communities. Judges review working demos, offline behavior, and deployment clarity without seeing peer scores until reveal.",
    organizerOrg: "Commons Lab",
    location: "Bengaluru, IN",
    format: "In-Person",
    status: "Judging",
    timezone: "Asia/Kolkata",
    dates: {
      eventStart: "2026-12-20T09:30:00.000Z",
      submissionDeadline: "2026-12-22T18:00:00.000Z",
    },
    tracks: [
      {
        id: "cs-transit",
        name: "Transit",
        description: "Live route alerts, accessibility metadata, and rider utilities.",
        instructions: null,
      },
      {
        id: "cs-resilience",
        name: "Field Resilience",
        description: "Low-bandwidth coordination tools for emergency teams.",
        instructions: "Demonstrate offline fallback behavior.",
      },
    ],
    schedule: [
      {
        id: "c1",
        phase: "01",
        title: "Build sprint closed",
        dateTime: "22 Dec, 23:30 IST",
        description: "All submissions locked for evaluation.",
      },
      {
        id: "c2",
        phase: "02",
        title: "Independent judging",
        dateTime: "24 Dec, 10:00 IST",
        description: "Three assigned reviewers score every entry blindly.",
      },
    ],
    prizes: [
      {
        id: "cp1",
        rank: "01",
        title: "Civic impact grant",
        amount: "INR 75,000",
        notes: "Includes deployment mentorship with partner agencies.",
      },
    ],
    faqs: [
      {
        id: "cf1",
        question: "When will standings be published?",
        answer:
          "After every assigned evaluation is submitted and the organizing panel reviews final scores.",
      },
    ],
    rules: {
      eligibility: "Open to developers, designers, and civic researchers.",
      soloAllowed: false,
      minTeamSize: 2,
      maxTeamSize: 4,
      judgesRequiredPerProject: 3,
      scoreScaleMax: 10,
      latePolicy: "No late submissions accepted after lock.",
      acceptedFileTypes: ["PDF", "PNG"],
      maxUploadSizeMb: 15,
    },
  },
  "open-tooling-buildathon": {
    id: "showcase-open-tooling",
    slug: "open-tooling-buildathon",
    docketCode: "VDT-103",
    name: "Open Tooling Buildathon",
    tagline:
      "Ship lightweight CLI utilities, browser extensions, and testing frameworks.",
    description:
      "A focused weekend hackathon rewarding fast, well-documented developer software with clear installation instructions, real benchmarks, and zero bloat. Solo builders and teams up to three are welcome.",
    organizerOrg: "Northstar Dev Collective",
    location: "Online",
    format: "Online",
    status: "Registration Open",
    timezone: "UTC",
    dates: {
      eventStart: "2027-01-09T10:00:00.000Z",
      submissionDeadline: "2027-01-11T18:00:00.000Z",
    },
    tracks: [
      {
        id: "ot-cli",
        name: "CLI & Local Tools",
        description: "Single-binary or zero-config utilities built for speed.",
        instructions: null,
      },
      {
        id: "ot-ext",
        name: "Browser Extensions",
        description: "Privacy-first extensions for everyday developer workflows.",
        instructions: null,
      },
    ],
    schedule: [
      {
        id: "o1",
        phase: "01",
        title: "Registration closes",
        dateTime: "08 Jan, 23:59 UTC",
        description: "Team rosters lock prior to kickoff.",
      },
      {
        id: "o2",
        phase: "02",
        title: "Submission deadline",
        dateTime: "11 Jan, 18:00 UTC",
        description: "Source links and documentation lock.",
      },
    ],
    prizes: [
      {
        id: "op1",
        rank: "01",
        title: "Best open-source release",
        amount: "$1,500",
        notes: "MIT or Apache-2.0 license required.",
      },
    ],
    faqs: [
      {
        id: "of1",
        question: "Are solo entries allowed?",
        answer: "Yes, teams of 1 to 3 participants may enter.",
      },
    ],
    rules: {
      eligibility: "Open worldwide to independent developers.",
      soloAllowed: true,
      minTeamSize: 1,
      maxTeamSize: 3,
      judgesRequiredPerProject: 2,
      scoreScaleMax: 10,
      latePolicy: "Cutoff enforced strictly in UTC.",
      acceptedFileTypes: ["PDF", "PNG", "JPG"],
      maxUploadSizeMb: 10,
    },
  },
  "campus-accessibility-jam": {
    id: "showcase-campus-a11y",
    slug: "campus-accessibility-jam",
    docketCode: "VDT-104",
    name: "Campus Accessibility Jam",
    tagline:
      "Assistive interfaces, keyboard-first web apps, and inclusive navigation tools.",
    description:
      "Student builders partnered with accessibility advocates to prototype practical tools for lecture halls, labs, and campus transit. Judging closed with all reviewer reasoning examined side by side before publication.",
    organizerOrg: "University Design Guild",
    location: "Pune, IN",
    format: "Hybrid",
    status: "Published",
    timezone: "Asia/Kolkata",
    dates: {
      eventStart: "2026-11-14T09:00:00.000Z",
      submissionDeadline: "2026-11-16T17:00:00.000Z",
    },
    tracks: [
      {
        id: "ca-nav",
        name: "Wayfinding",
        description: "Accessible indoor and outdoor route guidance.",
        instructions: null,
      },
      {
        id: "ca-study",
        name: "Learning Aids",
        description: "Captioning, tactile outputs, and screen-reader-first tools.",
        instructions: null,
      },
    ],
    schedule: [
      {
        id: "a1",
        phase: "01",
        title: "Results published",
        dateTime: "18 Nov, 17:00 IST",
        description: "Final verified leaderboard released.",
      },
    ],
    prizes: [
      {
        id: "ap1",
        rank: "01",
        title: "Grand prize",
        amount: "INR 40,000",
        notes: "Top weighted score across all tracks.",
      },
    ],
    faqs: [],
    rules: {
      eligibility: "University students across India.",
      soloAllowed: true,
      minTeamSize: 1,
      maxTeamSize: 4,
      judgesRequiredPerProject: 3,
      scoreScaleMax: 10,
      latePolicy: "Closed.",
      acceptedFileTypes: ["PDF", "PNG"],
      maxUploadSizeMb: 15,
    },
  },
};

export function getShowcaseEventDetail(slug: string): ShowcaseEventDetail | null {
  return DETAILS_BY_SLUG[slug] ?? null;
}

export function getShowcasePublishedResults(
  slug: string
): PublishedResultsData | null {
  const detail = DETAILS_BY_SLUG[slug];
  if (!detail) return null;

  if (slug !== "campus-accessibility-jam") {
    return {
      published: false,
      event: {
        id: detail.id,
        slug: detail.slug,
        name: detail.name,
        status: detail.status,
      },
      snapshot: null,
    };
  }

  return {
    published: true,
    event: {
      id: detail.id,
      slug: detail.slug,
      name: detail.name,
      status: detail.status,
    },
    snapshot: {
      id: "snap-campus-a11y-v1",
      version_number: 1,
      published_at: "2026-11-18T11:30:00.000Z",
      payload: {
        eventName: detail.name,
        eventSlug: detail.slug,
        ianaTimezone: detail.timezone,
        criteria: [
          { id: "c-impact", name: "Impact", weight: 35, maxScore: 10 },
          { id: "c-exec", name: "Execution", weight: 35, maxScore: 10 },
          { id: "c-usability", name: "Usability", weight: 30, maxScore: 10 },
        ],
        leaderboard: [
          {
            rank: 1,
            docketId: "CAJ-008",
            title: "Wayfinder A11y",
            tagline: "Step-free campus directions with spoken turn prompts and screen-reader landmarks.",
            teamName: "Quiet Compass",
            trackName: "Wayfinding",
            finalScore: 86.2,
            isTied: false,
            awards: ["Grand Prize"],
            criterionAverages: {
              "c-impact": 9.0,
              "c-exec": 8.3,
              "c-usability": 8.6,
            },
            githubUrl: null,
            liveDemoUrl: null,
          },
          {
            rank: 2,
            docketId: "CAJ-014",
            title: "LectureBridge",
            tagline: "Live slide-to-braille text stream synchronized for classroom displays.",
            teamName: "Tactile Lab",
            trackName: "Learning Aids",
            finalScore: 82.8,
            isTied: false,
            awards: ["Best Learning Aid"],
            criterionAverages: {
              "c-impact": 8.6,
              "c-exec": 8.1,
              "c-usability": 8.1,
            },
            githubUrl: null,
            liveDemoUrl: null,
          },
          {
            rank: 3,
            docketId: "CAJ-003",
            title: "ClearKeys",
            tagline: "Keyboard focus audit overlay that highlights dead tab traps during lab demos.",
            teamName: "Tab Order",
            trackName: "Learning Aids",
            finalScore: 79.4,
            isTied: false,
            awards: ["Finalist"],
            criterionAverages: {
              "c-impact": 7.8,
              "c-exec": 8.3,
              "c-usability": 7.7,
            },
            githubUrl: null,
            liveDemoUrl: null,
          },
        ],
      },
    },
  };
}
