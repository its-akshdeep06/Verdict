"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowRight, ShieldAlert } from "lucide-react";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button, Input } from "@/components/ui/Primitives";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import { getHomeRouteForRole, getWorkspaceName } from "@/lib/routes";
import { isValidEmail } from "@/lib/validators";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useVerdict();
  const { pushToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const searchParams = new URLSearchParams(window.location.search);
    const requestedRedirect = searchParams.get("redirect") ?? searchParams.get("next");
    const postAuthRedirect = requestedRedirect?.startsWith("/") && !requestedRedirect.startsWith("//") ? requestedRedirect : null;
    const nextErrors: { email?: string; password?: string } = {};
    if (!isValidEmail(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!password.trim()) {
      nextErrors.password = "Enter your password.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);
    let res;
    try {
      res = await login(email, password);
    } catch (error) {
      setErrors({
        form: error instanceof Error
          ? error.message
          : "Sign-in failed unexpectedly. Please try again.",
      });
      return;
    } finally {
      setLoading(false);
    }
    if (!res.ok) {
      setErrors({ form: res.error ?? "Unable to sign in. Check your credentials." });
      return;
    }
    if (!res.role) {
      pushToast(
        "Signed in",
        "Your account is active. Join a public event or accept an invitation to access a workspace.",
        "success"
      );
      router.push("/events");
      return;
    }
    pushToast("Signed in", `Entering ${getWorkspaceName(res.role)}`, "success");
    const roleRedirect = postAuthRedirect?.startsWith(`/${res.role}/`)
      ? postAuthRedirect
      : null;
    router.push(roleRedirect ?? getHomeRouteForRole(res.role));
  };

  return (
    <AuthShell
      eyebrow="Authentication · A01"
      title="Sign in to VERDICT"
      subtitle="Enter your email and password. You will be routed automatically to your event workspace."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {errors.form && (
          <div
            role="alert"
            className="flex items-start gap-2.5 border border-vermilion-border bg-vermilion-soft px-3.5 py-3 rounded-lg text-xs text-vermilion"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errors.form}</span>
          </div>
        )}

        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@organization.org"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-[0.08em] text-umber"
            >
              Password <span className="text-vermilion">*</span>
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-umber hover:text-vermilion underline underline-offset-2"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "login-password-error" : undefined}
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full bg-ivory border rounded-lg px-3.5 py-2.5 pr-10 text-sm text-ink placeholder:text-ash/70 focus:outline-none focus:ring-1 ${
                errors.password
                  ? "border-vermilion focus:border-vermilion focus:ring-vermilion"
                  : "border-stone-strong focus:border-ink focus:ring-ink"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ash hover:text-ink p-1 cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p id="login-password-error" role="alert" className="text-xs text-vermilion">
              {errors.password}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" loading={loading} className="w-full mt-2">
          Sign In
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="text-sm text-umber text-center">
        New participant?{" "}
        <Link
          href="/register"
          className="font-semibold text-ink hover:text-vermilion underline underline-offset-4"
        >
          Create a participant account
        </Link>
      </p>

    </AuthShell>
  );
}
