"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button, ButtonLink, Input } from "@/components/ui/Primitives";
import { isValidEmail } from "@/lib/validators";
import { authApi } from "@/services/verdictService";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }

    setError(undefined);
    setRequestError(null);
    setLoading(true);
    const result = await authApi.forgotPassword(email.trim());
    setLoading(false);

    if (!result.ok) {
      setRequestError(result.error.message || "Unable to request a recovery link. Please try again.");
      return;
    }

    setSubmitted(true);
  };

  return (
    <AuthShell
      eyebrow="Account Recovery · A03"
      title="Reset your password"
      subtitle="Enter your account email and we will send recovery instructions if a matching account exists."
    >
      {submitted ? (
        <div className="border border-pine-border bg-pine-soft/60 p-6 rounded-lg space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-pine shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-ink">
                Check your inbox
              </h2>
              <p className="text-xs text-umber leading-relaxed">
                If an account is associated with <strong>{email}</strong>, a password
                recovery link has been sent. For privacy, we do not disclose whether an
                address is registered.
              </p>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <ButtonLink href="/login" size="sm">
              Return to Sign In
            </ButtonLink>
            <Button variant="secondary" size="sm" onClick={() => setSubmitted(false)}>
              Use another email
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {requestError && (
            <div role="alert" className="rounded-lg border border-vermilion-border bg-vermilion-soft px-3.5 py-3 text-xs text-vermilion">
              {requestError}
            </div>
          )}
          <Input
            label="Email Address"
            type="email"
            placeholder="you@domain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            required
          />
          <Button type="submit" size="lg" loading={loading} className="w-full">
            Send Recovery Link
          </Button>
          <div className="text-center pt-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-umber hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
