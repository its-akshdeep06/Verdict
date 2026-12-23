"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Info, ShieldAlert } from "lucide-react";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button, Input } from "@/components/ui/Primitives";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import { isValidEmail, validatePassword } from "@/lib/validators";

export default function RegisterPage() {
  const router = useRouter();
  const { registerParticipant } = useVerdict();
  const { pushToast } = useToast();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clearErrors = (...keys: string[]) => {
    setErrors((previous) => {
      const nextErrors = { ...previous };
      keys.forEach((key) => delete nextErrors[key]);
      delete nextErrors.form;
      return nextErrors;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const requestedRedirect = new URLSearchParams(window.location.search).get("redirect");
    const postAuthRedirect = requestedRedirect?.startsWith("/") && !requestedRedirect.startsWith("//") ? requestedRedirect : null;
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Enter your full name.";
    if (!isValidEmail(email)) next.email = "Enter a valid email address.";
    const pwErr = validatePassword(password);
    if (pwErr) next.password = pwErr;
    if (confirm !== password) next.confirm = "Passwords do not match.";
    if (!terms) next.terms = "You must accept the event participation rules to register.";

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setErrors({});
    setLoading(true);
    const res = await registerParticipant(name, email, password);
    setLoading(false);
    if (!res.ok) {
      setErrors({ form: res.error ?? "Could not create account." });
      return;
    }
    if (res.emailVerificationRequired) {
      pushToast("Confirm your email", "Check your inbox before signing in.", "success");
      router.push("/login" + (postAuthRedirect ? "?redirect=" + encodeURIComponent(postAuthRedirect) : ""));
      return;
    }
    pushToast("Participant account created", "Welcome to Participant Workspace.", "success");
    router.push(postAuthRedirect ?? "/participant/dashboard");
  };

  return (
    <AuthShell
      eyebrow="Participant Registration · A02"
      title="Create your account"
      subtitle="Public registration creates a participant account for entering hackathons and submitting projects."
    >
      {/* Explicitly reinforces spec: NO role selector for elevated roles */}
      <div className="flex items-start gap-2.5 border border-stone bg-paper-soft px-3.5 py-3 rounded-lg text-xs text-umber">
        <Info className="h-4 w-4 text-verdigris shrink-0 mt-0.5" />
        <span>
          Judge and Organizer access is strictly invitation-controlled by event hosts.
          No elevated role selection is offered during self-registration.
        </span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errors.form && (
          <div
            role="alert"
            className="flex items-center gap-2 border border-vermilion-border bg-vermilion-soft px-3.5 py-2.5 text-xs text-vermilion rounded-lg"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {errors.form}
          </div>
        )}

        <Input
          label="Full Name"
          autoComplete="name"
          placeholder="Jordan Patel"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            clearErrors("name");
          }}
          error={errors.name}
          required
        />

        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@domain.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearErrors("email");
          }}
          error={errors.email}
          required
        />

        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters with letters & numbers"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearErrors("password", "confirm");
          }}
          error={errors.password}
          required
        />

        <Input
          label="Confirm Password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            clearErrors("confirm");
          }}
          error={errors.confirm}
          required
        />

        <div className="space-y-1.5 pt-1">
          <label className="flex items-start gap-2.5 text-xs text-umber cursor-pointer leading-relaxed">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => {
                setTerms(e.target.checked);
                if (e.target.checked) clearErrors("terms");
              }}
              required
              aria-invalid={Boolean(errors.terms)}
              aria-describedby={errors.terms ? "register-terms-error" : undefined}
              className="mt-0.5 accent-ink cursor-pointer"
            />
            <span>
              I agree to abide by event submission policies, disclosure rules, and
              never include passwords or private tokens in project fields.
            </span>
          </label>
          {errors.terms && (
            <p id="register-terms-error" role="alert" className="text-xs text-vermilion">
              {errors.terms}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" loading={loading} className="w-full">
          Register as Participant
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="text-sm text-umber text-center">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-semibold text-ink hover:text-vermilion underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
