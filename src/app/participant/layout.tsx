import type { ReactNode } from "react";
import { WorkspaceGuard } from "@/components/auth/WorkspaceGuard";

export default function ParticipantLayout({ children }: { children: ReactNode }) {
  return <WorkspaceGuard role="participant" returnTo="/participant/dashboard">{children}</WorkspaceGuard>;
}
