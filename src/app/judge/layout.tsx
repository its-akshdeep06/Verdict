import type { ReactNode } from "react";
import { WorkspaceGuard } from "@/components/auth/WorkspaceGuard";

export default function JudgeLayout({ children }: { children: ReactNode }) {
  return <WorkspaceGuard role="judge" returnTo="/judge/dashboard">{children}</WorkspaceGuard>;
}
