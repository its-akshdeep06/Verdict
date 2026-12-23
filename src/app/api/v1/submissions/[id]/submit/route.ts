import crypto from "node:crypto";
import { apiOk, DomainError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/server/auth/guards";
import { submissionFinalizeSchema } from "@/lib/schemas";
import { sha256Json } from "@/lib/crypto";
import { throwMappedRpcError } from "@/server/http/rpcError";
import { sendTransactionalEmail } from "@/server/notifications";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { supabase, user } = await requireAuthenticatedUser({
      requireVerifiedEmail: true,
    });

    const { data: sub } = await supabase
      .from("submissions")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!sub) {
      throw new DomainError(404, "NOT_FOUND", "Submission not found.");
    }

    // Server-side full validation before atomic final lock
    const parsed = submissionFinalizeSchema.safeParse({
      title: sub.title,
      tagline: sub.tagline,
      trackId: sub.track_id ?? "",
      problem: sub.problem,
      targetUsers: sub.target_users,
      solution: sub.solution,
      valueProposition: sub.value_proposition,
      differentiator: sub.differentiator,
      features: sub.features,
      techStack: sub.tech_stack,
      githubUrl: sub.github_url,
      liveDemoUrl: sub.live_demo_url,
      videoUrl: sub.video_url,
      preExistingWorkDisclosure: sub.pre_existing_work_disclosure,
      aiToolsDisclosure: sub.ai_tools_disclosure,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
      }
      throw new DomainError(
        422,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Complete all required submission fields before submitting.",
        fieldErrors
      );
    }

    const contentSha256 = sha256Json(parsed.data);
    const receiptCode = `RCPT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const { data, error } = await supabase.rpc(
      "submit_submission_atomic" as never,
      {
        p_submission_id: id,
        p_receipt_code: receiptCode,
        p_content_sha256: contentSha256,
      } as never
    );

    if (error) {
      throwMappedRpcError(error);
    }

    await sendTransactionalEmail({
      to: user.email,
      subject: `Submission receipt: ${sub.title} (${receiptCode})`,
      text: `Your submission "${sub.title}" (${sub.docket_id}) is locked. Receipt code: ${receiptCode}. SHA-256: ${contentSha256}`,
      html: `<p>Your submission <strong>${sub.title}</strong> (${sub.docket_id}) has been finalized and locked.</p><p>Receipt Code: <code>${receiptCode}</code></p><p>Integrity Digest: <code>${contentSha256}</code></p>`,
    });

    return apiOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}
