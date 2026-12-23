import type { ReactNode } from "react";
import { WorkspaceGuard } from "@/components/auth/WorkspaceGuard";

export default function OrganizerLayout({ children }: { children: ReactNode }) {
  return <WorkspaceGuard role="organizer" returnTo="/organizer/dashboard">{children}</WorkspaceGuard>;
}
