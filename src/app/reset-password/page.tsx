"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button, ButtonLink, Input } from "@/components/ui/Primitives";
import { validatePassword } from "@/lib/validators";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { authApi } from "@/services/verdictService";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  const recoveryType = searchParams.get("type");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (active && event === "PASSWORD_RECOVERY") {
        setRecoveryReady(true);
        setRecoveryError(null);
      }
    });

    const prepareRecoverySession = async () => {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (error) {
          setRecoveryError("This password reset link is invalid or has expired. Request a new link to continue.");
          return;
        }
        setRecoveryReady(true);
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete("code");
        nextUrl.searchParams.delete("type");
        window.history.replaceState({}, "", nextUrl.pathname + nextUrl.search + nextUrl.hash);
        return;
      }

      const { data, error } = await supabase.auth.getSession();
      if (!active) return;
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const hasRecoveryCallback = recoveryType === "recovery" || hashParams.get("type") === "recovery";
      if (!error && data.session && hasRecoveryCallback) {
        setRecoveryReady(true);
        return;
      }
      setRecoveryError("The recovery link is missing or has expired. Request a fresh link to set a new password.");
    };

    void prepareRecoverySession();
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [code, recoveryType]);

  if (!recoveryReady && !done) {
    return (
      <div className="border border-vermilion-border bg-vermilion-soft/50 p-6 rounded-lg space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-vermilion shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-ink">
              {recoveryError ? "Reset link missing or expired" : "Verifying recovery link"}
            </h2>
            <p className="text-xs text-umber leading-relaxed">
              {recoveryError ?? "Verifying your secure password recovery session…"}
            </p>
          </div>
        </div>
        {recoveryError && (
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/forgot-password" size="sm">Request New Link</ButtonLink>
            <ButtonLink href="/login" variant="secondary" size="sm">Back to Sign In</ButtonLink>
          </div>
        )}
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
              Your password has been updated. Sign in with your new password to continue.
            </p>
          </div>
        </div>
        <ButtonLink href="/login" size="sm">
          Sign In Now
        </ButtonLink>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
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
    setRequestError(null);
    setLoading(true);
    const result = await authApi.resetPassword(password);
    setLoading(false);
    if (!result.ok) {
      setRequestError(result.error.message || "Unable to update your password. Request a new recovery link and try again.");
      return;
    }
    setDone(true);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {requestError && (
        <div role="alert" className="rounded-lg border border-vermilion-border bg-vermilion-soft px-3.5 py-3 text-xs text-vermilion">
          {requestError}
        </div>
      )}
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
