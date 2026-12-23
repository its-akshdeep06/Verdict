"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, ShieldAlert } from "lucide-react";
import { cn, getCountdownParts, safeExternalHref } from "@/lib/formatters";

/* ---------------- BUTTON ---------------- */
export type ButtonVariant = "primary" | "secondary" | "accent" | "ghost" | "danger" | "outlineLight";
export type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "group btn-sheen inline-flex items-center justify-center gap-2 font-medium tracking-[-0.01em] transition-all duration-200 ease-out select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.985] rounded-lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-paper hover:bg-ink-soft border border-ink shadow-[0_2px_0_rgba(20,18,16,0.22)] hover:shadow-[0_6px_16px_-6px_rgba(20,18,16,0.4)]",
  secondary:
    "bg-ivory text-ink hover:bg-bone border border-stone-strong hover:border-ink hover:shadow-[0_4px_12px_-6px_rgba(20,18,16,0.18)]",
  accent:
    "bg-vermilion text-paper hover:bg-vermilion-hover border border-vermilion shadow-[0_2px_0_rgba(124,29,22,0.28)] hover:shadow-[0_8px_18px_-6px_rgba(181,50,36,0.45)]",
  ghost:
    "bg-transparent text-umber hover:text-ink hover:bg-bone/80 border border-transparent hover:translate-y-0",
  danger:
    "bg-vermilion-soft text-vermilion hover:bg-vermilion hover:text-paper border border-vermilion-border",
  outlineLight:
    "bg-transparent text-paper hover:bg-paper/10 border border-paper/30 hover:border-paper/60",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "text-xs px-3 py-1.5 min-h-[32px]",
  md: "text-sm px-4 py-2 min-h-[40px]",
  lg: "text-sm px-6 py-3 min-h-[48px]",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...rest}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends React.ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...rest}
    >
      {children}
    </Link>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: "sm" | "md";
}

export function IconButton({
  label,
  size = "md",
  className,
  children,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center rounded-lg border border-transparent text-umber hover:text-ink hover:bg-bone/80 hover:border-stone transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-95",
        size === "sm" ? "h-8 w-8" : "h-9 w-9",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ---------------- FORM CONTROLS ---------------- */
const fieldBase =
  "w-full bg-ivory border border-stone-strong text-ink placeholder:text-ash/70 rounded-lg px-3.5 py-2.5 text-sm transition-all duration-150 hover:border-umber/60 focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10 disabled:bg-bone disabled:text-ash";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className, ...rest }: InputProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-[0.08em] text-umber">
          {label}
          {rest.required && <span className="text-vermilion ml-1">*</span>}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={cn(
          fieldBase,
          error && "border-vermilion focus:border-vermilion focus:ring-vermilion",
          className
        )}
        {...rest}
      />
      {error && (
        <p role="alert" className="text-xs text-vermilion flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-ash">{hint}</p>}
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Textarea({ label, error, hint, id, className, ...rest }: TextareaProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-[0.08em] text-umber">
          {label}
          {rest.required && <span className="text-vermilion ml-1">*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        aria-invalid={Boolean(error)}
        className={cn(
          fieldBase,
          "min-h-[104px] leading-relaxed resize-y",
          error && "border-vermilion focus:border-vermilion focus:ring-vermilion",
          className
        )}
        {...rest}
      />
      {error && (
        <p role="alert" className="text-xs text-vermilion flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-ash">{hint}</p>}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Select({ label, error, hint, id, className, children, ...rest }: SelectProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-[0.08em] text-umber">
          {label}
          {rest.required && <span className="text-vermilion ml-1">*</span>}
        </label>
      )}
      <select
        id={inputId}
        aria-invalid={Boolean(error)}
        className={cn(
          fieldBase,
          "cursor-pointer",
          error && "border-vermilion focus:border-vermilion focus:ring-vermilion",
          className
        )}
        {...rest}
      >
        {children}
      </select>
      {error && (
        <p role="alert" className="text-xs text-vermilion">{error}</p>
      )}
      {!error && hint && <p className="text-xs text-ash">{hint}</p>}
    </div>
  );
}

/* ---------------- CONTAINERS ---------------- */
export function Card({
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-ivory border border-stone rounded-xl transition-colors duration-200",
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  accent,
  href,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: "default" | "vermilion" | "pine" | "brass" | "verdigris";
  href?: string;
}) {
  const barColor =
    accent === "vermilion"
      ? "bg-vermilion"
      : accent === "pine"
      ? "bg-pine"
      : accent === "brass"
      ? "bg-brass"
      : accent === "verdigris"
      ? "bg-verdigris"
      : "bg-ink";

  const inner = (
    <div
      className={cn(
        "group relative bg-ivory border border-stone rounded-xl p-5 transition-all duration-200",
        href && "lift-card-subtle hover:bg-paper-soft cursor-pointer"
      )}
    >
      <span
        className={cn(
          "block h-[2px] w-7 mb-4 transition-all duration-300 ease-out",
          href && "group-hover:w-12",
          barColor
        )}
      />
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
        {label}
      </p>
      <p className="font-editorial text-3xl sm:text-[34px] font-semibold leading-none tracking-[-0.02em] text-ink mt-2 font-tabular">
        {value}
      </p>
      {sublabel && (
        <p className="text-xs text-umber mt-2.5 leading-snug">{sublabel}</p>
      )}
    </div>
  );

  if (href) return <Link href={href} className="block">{inner}</Link>;
  return inner;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  tone = "dark",
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b pb-5",
        tone === "light" ? "border-chamber-rule" : "border-stone",
        className
      )}
    >
      <div className="space-y-1.5 max-w-2xl">
        {eyebrow && (
          <p
            className={cn(
              "font-mono text-[11px] uppercase tracking-[0.16em]",
              tone === "light" ? "text-brass-bright" : "text-vermilion"
            )}
          >
            {eyebrow}
          </p>
        )}
        <h2
          className={cn(
            "font-editorial text-2xl sm:text-3xl font-semibold tracking-[-0.025em] leading-[1.15]",
            tone === "light" ? "text-paper" : "text-ink"
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              "text-sm leading-relaxed",
              tone === "light" ? "text-stone" : "text-umber"
            )}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2.5">{action}</div>}
    </div>
  );
}

/* ---------------- STATUS BADGE ---------------- */
export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = status.toLowerCase();
  let styles = "bg-bone text-umber border-stone-strong";
  let dot = "bg-ash";

  if (
    s.includes("published") ||
    s.includes("submitted") ||
    s.includes("complete") ||
    s.includes("active") ||
    s.includes("verified") ||
    s.includes("open")
  ) {
    styles = "bg-pine-soft text-pine border-pine-border";
    dot = "bg-pine";
  } else if (
    s.includes("progress") ||
    s.includes("draft") ||
    s.includes("review insights") ||
    s.includes("results ready") ||
    s.includes("invited") ||
    s.includes("judging")
  ) {
    styles = "bg-brass-soft text-brass border-brass-border";
    dot = "bg-brass";
  } else if (
    s.includes("reopen") ||
    s.includes("revision") ||
    s.includes("conflict") ||
    s.includes("tied") ||
    s.includes("tie") ||
    s.includes("failed") ||
    s.includes("incomplete")
  ) {
    styles = "bg-vermilion-soft text-vermilion border-vermilion-border";
    dot = "bg-vermilion";
  } else if (s.includes("locked") || s.includes("archived") || s.includes("closed")) {
    styles = "bg-ink text-paper border-ink";
    dot = "bg-brass-bright";
  } else if (s.includes("aligned") || s.includes("moderate") || s.includes("wide range")) {
    styles = "bg-verdigris-soft text-verdigris border-verdigris-border";
    dot = "bg-verdigris";
  }

  const isLive =
    s.includes("submission open") ||
    s.includes("registration open") ||
    s.includes("review insights") ||
    s === "judging";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] whitespace-nowrap transition-all duration-200",
        styles,
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full shrink-0",
          dot,
          isLive && "animate-seal-pulse"
        )}
      />
      {status}
    </span>
  );
}

/* ---------------- PROGRESS BAR ---------------- */
export function ProgressBar({
  value,
  max = 100,
  label,
  tone = "ink",
  showPercent = false,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  tone?: "ink" | "pine" | "vermilion" | "brass" | "verdigris";
  showPercent?: boolean;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const fill =
    tone === "pine"
      ? "bg-pine"
      : tone === "vermilion"
      ? "bg-vermilion"
      : tone === "brass"
      ? "bg-brass"
      : tone === "verdigris"
      ? "bg-verdigris"
      : "bg-ink";

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-xs">
          {label && <span className="text-umber font-medium">{label}</span>}
          {showPercent && (
            <span className="font-mono text-[11px] text-ink font-tabular">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div className="h-2 w-full bg-bone overflow-hidden rounded-full">
        <div
          className={cn("h-full rounded-full transition-all duration-700 ease-out", fill)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ---------------- COUNTDOWN ---------------- */
export function Countdown({
  targetIso,
  timezone = "UTC",
  label,
  compact = false,
}: {
  targetIso: string;
  timezone?: string;
  label?: string;
  compact?: boolean;
}) {
  const [parts, setParts] = useState(() => getCountdownParts(targetIso));
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    setParts(getCountdownParts(targetIso));
    const id = window.setInterval(() => {
      setParts(getCountdownParts(targetIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (!mounted) {
    return (
      <span className="font-mono text-xs text-ash uppercase tracking-[0.08em]">
        Calculating deadline…
      </span>
    );
  }

  if (parts.isPast) {
    return (
      <span className="font-mono text-xs uppercase tracking-[0.1em] text-vermilion font-medium">
        {label ? `${label}: ` : ""}Cutoff Passed ({timezone})
      </span>
    );
  }

  if (compact) {
    return (
      <span className="font-mono text-xs text-ink font-tabular">
        {parts.days}d {String(parts.hours).padStart(2, "0")}h{" "}
        {String(parts.minutes).padStart(2, "0")}m{" "}
        <span className="text-ash">{timezone}</span>
      </span>
    );
  }

  const cells = [
    { val: parts.days, unit: "Days" },
    { val: parts.hours, unit: "Hrs" },
    { val: parts.minutes, unit: "Min" },
    { val: parts.seconds, unit: "Sec" },
  ];

  return (
    <div className="space-y-1.5">
      {label && (
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash">
          {label} · {timezone}
        </p>
      )}
      <div className="inline-flex items-stretch border border-stone bg-ivory rounded-xl overflow-hidden divide-x divide-stone shadow-xs">
        {cells.map((c) => (
          <div key={c.unit} className="px-3 py-2 text-center min-w-[54px]">
            <div className="font-mono text-lg font-semibold leading-none text-ink font-tabular">
              {String(c.val).padStart(2, "0")}
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-ash mt-1">
              {c.unit}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- SAFE LINK FIELD ---------------- */
export function LinkField({
  label,
  url,
  note,
}: {
  label: string;
  url?: string;
  note?: string;
}) {
  const safe = safeExternalHref(url);
  if (!safe) {
    return (
      <div className="flex items-center justify-between border border-stone bg-paper-soft px-3.5 py-2.5 rounded-lg">
        <span className="text-xs font-medium text-umber">{label}</span>
        <span className="font-mono text-[11px] text-ash">Not provided</span>
      </div>
    );
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="group flex items-center justify-between gap-3 border border-stone bg-ivory hover:border-ink px-3.5 py-2.5 rounded-lg transition-all duration-200 hover:-translate-y-[1px] hover:shadow-sm"
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink">{label}</p>
        <p className="font-mono text-[11px] text-ash truncate mt-0.5">{safe}</p>
        {note && <p className="text-[11px] text-umber mt-0.5">{note}</p>}
      </div>
      <ExternalLink className="h-3.5 w-3.5 text-ash group-hover:text-vermilion transition-colors shrink-0" />
    </a>
  );
}
