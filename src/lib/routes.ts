import type { UserRole } from "@/types/verdict";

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
      return "Participant Workspace";
    case "judge":
      return "Judge Workspace";
    case "organizer":
      return "Organizer Workspace";
  }
}