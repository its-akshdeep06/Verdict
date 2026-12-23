import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/types";

export interface AuditEntryInput {
  eventId: string;
  actorUserId: string;
  actorRole: "participant" | "judge" | "organizer" | "system";
  action: string;
  entityType: string;
  entityId?: string;
  reason?: string;
  oldValue?: Json;
  newValue?: Json;
}

/**
 * Append-only audit writer backed by public.audit_logs.
 * UPDATE and DELETE are blocked by PostgreSQL trigger trg_audit_no_update_delete.
 */
export async function writeAuditLog(
  supabase: SupabaseClient<Database>,
  entry: AuditEntryInput
): Promise<void> {
  const { error } = await supabase.from("audit_logs").insert({
    event_id: entry.eventId,
    actor_user_id: entry.actorUserId,
    actor_role: entry.actorRole,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    reason: entry.reason ?? null,
    old_value: entry.oldValue ?? null,
    new_value: entry.newValue ?? null,
  });

  if (error) {
    console.error("[VERDICT AUDIT] Failed to write audit log:", error.message);
  }
}
