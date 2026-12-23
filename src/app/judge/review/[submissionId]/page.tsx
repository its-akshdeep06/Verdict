import { redirect } from "next/navigation";

export default async function JudgeReviewRedirect({
  params,
}: {
  params: Promise<{ submissionId: string }>;
}) {
  const { submissionId } = await params;
  redirect("/judge/projects/" + encodeURIComponent(submissionId));
}