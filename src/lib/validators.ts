import type { Submission } from "@/types/verdict";

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidHttpUrl(url: string): boolean {
  if (!url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Include at least one letter and one number.";
  }
  return null;
}

export interface SubmissionValidationResult {
  isValid: boolean;
  errorsByStep: Record<number, Record<string, string>>;
  flatErrors: string[];
}

export function validateSubmissionForStep(
  submission: Partial<Submission>,
  step: number
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (!submission.title?.trim() || submission.title.trim().length < 3) {
      errors.title = "Enter a project title (at least 3 characters).";
    }
    if (!submission.tagline?.trim() || submission.tagline.trim().length < 10) {
      errors.tagline = "Write a concise tagline (at least 10 characters).";
    }
    if (!submission.trackId?.trim()) {
      errors.trackId = "Select an event track for this submission.";
    }
  }

  if (step === 2) {
    if (!submission.problem?.trim() || submission.problem.trim().length < 25) {
      errors.problem = "Describe the problem clearly (at least 25 characters).";
    }
    if (!submission.targetUsers?.trim()) {
      errors.targetUsers = "Identify who experiences this problem.";
    }
    if (!submission.solution?.trim() || submission.solution.trim().length < 25) {
      errors.solution = "Explain your proposed solution (at least 25 characters).";
    }
    if (!submission.valueProposition?.trim()) {
      errors.valueProposition = "State why this solution matters.";
    }
  }

  if (step === 3) {
    if (!submission.differentiator?.trim() || submission.differentiator.trim().length < 20) {
      errors.differentiator = "Describe what makes your approach different.";
    }
    if (!submission.features || submission.features.filter((f) => f.trim()).length === 0) {
      errors.features = "List at least one key feature.";
    }
  }

  if (step === 4) {
    if (!submission.techStack || submission.techStack.filter((t) => t.trim()).length === 0) {
      errors.techStack = "Add at least one technology used.";
    }
    if (!submission.githubUrl?.trim() || !isValidHttpUrl(submission.githubUrl)) {
      errors.githubUrl = "Enter a valid http(s) repository URL. Do not paste tokens or passwords.";
    }
    if (submission.liveDemoUrl?.trim() && !isValidHttpUrl(submission.liveDemoUrl)) {
      errors.liveDemoUrl = "Enter a valid http(s) live demo URL or leave blank.";
    }
    if (submission.videoUrl?.trim() && !isValidHttpUrl(submission.videoUrl)) {
      errors.videoUrl = "Enter a valid http(s) demo video URL or leave blank.";
    }
  }

  if (step === 5) {
    if (!submission.preExistingWorkDisclosure?.trim()) {
      errors.preExistingWorkDisclosure =
        "Provide a disclosure statement (write 'None' if built entirely during the event).";
    }
    if (!submission.aiToolsDisclosure?.trim()) {
      errors.aiToolsDisclosure =
        "Provide an AI tools disclosure (write 'None' if no AI tools were used).";
    }
  }

  return errors;
}

export function validateFullSubmission(
  submission: Partial<Submission>
): SubmissionValidationResult {
  const errorsByStep: Record<number, Record<string, string>> = {};
  const flatErrors: string[] = [];

  for (let step = 1; step <= 5; step++) {
    const stepErrors = validateSubmissionForStep(submission, step);
    if (Object.keys(stepErrors).length > 0) {
      errorsByStep[step] = stepErrors;
      flatErrors.push(...Object.values(stepErrors));
    }
  }

  return {
    isValid: flatErrors.length === 0,
    errorsByStep,
    flatErrors,
  };
}
