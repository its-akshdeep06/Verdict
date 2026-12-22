"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button, ButtonLink, Input } from "@/components/ui/Primitives";
import { validatePassword } from "@/lib/validators";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  // Missing or expired token recovery message
  if (!token || token === "expired") {
    return (
      <div className="border border-vermilion-border bg-vermilion-soft/50 p-6 rounded-lg space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-vermilion shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-ink">
              Reset link missing or expired
            </h2>
            <p className="text-xs text-umber leading-relaxed">
              This recovery link is no longer valid. Request a fresh reset link to set a
              new password safely.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/forgot-password" size="sm">
            Request New Link
          </ButtonLink>
          <ButtonLink href="/login" variant="secondary" size="sm">
            Back to Sign In
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="border border-pine-border bg-pine-soft/60 p-6 rounded-lg space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-pine shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-ink">Password updated</h2>
            <p className="text-xs text-umber leading-relaxed">
              Your password has been updated in this demo flow. Sign in with your
              credentials to continue.
            </p>
          </div>
        </div>
        <ButtonLink href="/login" size="sm">
          Sign In Now
        </ButtonLink>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: { password?: string; confirm?: string } = {};
    const err = validatePassword(password);
    if (err) next.password = err;
    if (confirm !== password) next.confirm = "Passwords do not match.";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setDone(true);
    }, 300);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Input
        label="New Password"
        type="password"
        placeholder="At least 8 characters with letters & numbers"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
        required
      />
      <Input
        label="Confirm New Password"
        type="password"
        placeholder="Re-enter your new password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={errors.confirm}
        required
      />
      <Button type="submit" size="lg" loading={loading} className="w-full">
        Update Password
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account Recovery · A04"
      title="Set a new password"
      subtitle="Choose a strong password to regain access to your VERDICT workspace."
    >
      <Suspense fallback={<div className="text-xs text-ash">Verifying recovery link…</div>}>
        <ResetPasswordInner />
      </Suspense>
    </AuthShell>
  );
}
