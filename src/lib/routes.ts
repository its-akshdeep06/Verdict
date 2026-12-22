import type { RouteArea, UserRole } from "@/types/verdict";

export interface RouteContract {
  id: string;
  path: string;
  area: RouteArea;
  title: string;
}

/** Exact 27 route templates defined in VERDICT Frontend Development Blueprint p. 3 */
export const ROUTE_CONTRACTS: RouteContract[] = [
  // Public (4)
  { id: "P01", path: "/", area: "public", title: "Landing Page" },
  { id: "P02", path: "/events", area: "public", title: "Explore Events" },
  { id: "P03", path: "/events/[eventSlug]", area: "public", title: "Event Details" },
  { id: "P04", path: "/events/[eventSlug]/results", area: "public", title: "Published Results" },
  // Auth (4)
  { id: "A01", path: "/login", area: "auth", title: "Sign In" },
  { id: "A02", path: "/register", area: "auth", title: "Register" },
  { id: "A03", path: "/forgot-password", area: "auth", title: "Forgot Password" },
  { id: "A04", path: "/reset-password", area: "auth", title: "Reset Password" },
  // Participant (5)
  { id: "PA01", path: "/participant/dashboard", area: "participant", title: "Mission Dashboard" },
  { id: "PA02", path: "/participant/team", area: "participant", title: "My Team" },
  { id: "PA03", path: "/participant/submission", area: "participant", title: "Project Submission" },
  { id: "PA04", path: "/participant/submission/preview", area: "participant", title: "Submission Preview" },
  { id: "PA05", path: "/participant/submission/status", area: "participant", title: "Submission Status" },
  // Judge (4)
  { id: "J01", path: "/judge/dashboard", area: "judge", title: "Chamber Dashboard" },
  { id: "J02", path: "/judge/projects", area: "judge", title: "Assigned Projects" },
  { id: "J03", path: "/judge/projects/[submissionId]", area: "judge", title: "Project Evaluation" },
  { id: "J04", path: "/judge/insights", area: "judge", title: "Evaluation Insights" },
  // Organizer (10)
  { id: "O01", path: "/organizer/dashboard", area: "organizer", title: "Command Dashboard" },
  { id: "O02", path: "/organizer/event", area: "organizer", title: "Event Setup" },
  { id: "O03", path: "/organizer/teams", area: "organizer", title: "Teams & Participants" },
  { id: "O04", path: "/organizer/submissions", area: "organizer", title: "Project Submissions" },
  { id: "O05", path: "/organizer/judges", area: "organizer", title: "Judge Management" },
  { id: "O06", path: "/organizer/assignments", area: "organizer", title: "Judge Assignments" },
  { id: "O07", path: "/organizer/rubric", area: "organizer", title: "Rubric Builder" },
  { id: "O08", path: "/organizer/judging", area: "organizer", title: "Judging Progress" },
  { id: "O09", path: "/organizer/insights", area: "organizer", title: "Evaluation Insights" },
  { id: "O10", path: "/organizer/results", area: "organizer", title: "Results & Publishing" },
];

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case "participant":
      return "/participant/dashboard";
    case "judge":
      return "/judge/dashboard";
    case "organizer":
      return "/organizer/dashboard";
  }
}

export function getWorkspaceName(role: UserRole): string {
  switch (role) {
    case "participant":
      return "Mission Scrolls";
    case "judge":
      return "Review Chamber";
    case "organizer":
      return "Command Hall";
  }
}
