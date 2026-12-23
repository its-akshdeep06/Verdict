import { z } from "zod";
import { DomainError } from "@/lib/api/response";

export async function parseJsonBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T
): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new DomainError(422, "VALIDATION_ERROR", "Invalid JSON request body.");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const path = issue.path.join(".") || "form";
      fieldErrors[path] = [...(fieldErrors[path] ?? []), issue.message];
    }
    throw new DomainError(
      422,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Request validation failed.",
      fieldErrors
    );
  }

  return parsed.data;
}
