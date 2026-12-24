"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, ShieldAlert } from "lucide-react";
import { cn, getCountdownParts, safeExternalHref } from "@/lib/formatters";

type ButtonVariant = "primary" | "secondary" | "accent" | "ghost" | "danger" | "outlineLight";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "group inline-flex items-center justify-center gap-2 font-medium tracking-[-0.01em] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out select-none cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.985] rounded-[9px] whitespace-nowrap";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-ivory hover:bg-ink-soft border border-ink apple-shadow-sm",
  secondary:
    "bg-ivory text-ink hover:bg-paper-soft border border-stone-strong hover:border-ink/40 apple-shadow-sm",
  accent:
    "bg-accent text-accent-ink hover:bg-accent-hover border border-accent apple-shadow-sm",
  ghost:
    "bg-transparent text-umber hover:text-ink hover:bg-bone border border-transparent",
  danger:
    "bg-vermilion-soft text-vermilion hover:bg-vermilion hover:text-ivory border border-vermilion-border",
  outlineLight:
    "bg-transparent text-chamber-ink hover:bg-chamber-ink/10 border border-chamber-ink/30 hover:border-chamber-ink/60",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "text-[13px] px-3.5 py-1.5 min-h-[34px]",
  md: "text-sm px-4 py-2 min-h-[40px]",
  lg: "text-[15px] px-5 py-2.5 min-h-[44px]",
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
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
      aria-busy={loading || undefined}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...rest}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends React.ComponentProps<typeof Link> {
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

const fieldBase =
  "w-full bg-ivory border border-stone-strong text-ink placeholder:text-ash/80 rounded-[9px] px-3.5 py-2.5 text-sm transition-[border-color,box-shadow] duration-150 hover:border-umber/50 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:bg-bone disabled:text-ash disabled:cursor-not-allowed";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className, ...rest }: InputProps) {
  const generatedId = React.useId().replace(/:/g, "");
  const inputId =
    id ||
    (label
      ? `${label.toLowerCase().replace(/\s+/g, "-")}-${generatedId}`
      : generatedId);
  const describedBy =
    [
      rest["aria-describedby"],
      error && inputId ? `${inputId}-error` : undefined,
      !error && hint && inputId ? `${inputId}-hint` : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-medium text-ink">
          {label}
          {rest.required && <span className="text-vermilion ml-1">*</span>}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          fieldBase,
          error && "border-vermilion focus:border-vermilion focus:ring-vermilion/15",
          className
        )}
        {...rest}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {error && (
        <p id={inputId ? `${inputId}-error` : undefined} role="alert" className="text-xs text-vermilion flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {!error && hint && <p id={inputId ? `${inputId}-hint` : undefined} className="text-xs text-ash">{hint}</p>}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Textarea({ label, error, hint, id, className, ...rest }: TextareaProps) {
  const generatedId = React.useId().replace(/:/g, "");
  const inputId =
    id ||
    (label
      ? `${label.toLowerCase().replace(/\s+/g, "-")}-${generatedId}`
      : generatedId);
  const describedBy =
    [
      rest["aria-describedby"],
      error && inputId ? `${inputId}-error` : undefined,
      !error && hint && inputId ? `${inputId}-hint` : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-medium text-ink">
          {label}
          {rest.required && <span className="text-vermilion ml-1">*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        className={cn(
          fieldBase,
          "min-h-[104px] leading-relaxed resize-y",
          error && "border-vermilion focus:border-vermilion focus:ring-vermilion/15",
          className
        )}
        {...rest}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {error && (
        <p id={inputId ? `${inputId}-error` : undefined} role="alert" className="text-xs text-vermilion flex items-center gap-1.5">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
      {!error && hint && <p id={inputId ? `${inputId}-hint` : undefined} className="text-xs text-ash">{hint}</p>}
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Select({ label, error, hint, id, className, children, ...rest }: SelectProps) {
  const generatedId = React.useId().replace(/:/g, "");
  const inputId =
    id ||
    (label
      ? `${label.toLowerCase().replace(/\s+/g, "-")}-${generatedId}`
      : generatedId);
  const describedBy =
    [
      rest["aria-describedby"],
      error && inputId ? `${inputId}-error` : undefined,
      !error && hint && inputId ? `${inputId}-hint` : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-medium text-ink">
          {label}
          {rest.required && <span className="text-vermilion ml-1">*</span>}
        </label>
      )}
      <select
        id={inputId}
        className={cn(
          fieldBase,
          "cursor-pointer",
          error && "border-vermilion focus:border-vermilion focus:ring-vermilion/15",
          className
        )}
        {...rest}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      >
        {children}
      </select>
      {error && (
        <p id={inputId ? `${inputId}-error` : undefined} role="alert" className="text-xs text-vermilion">{error}</p>
      )}
      {!error && hint && <p id={inputId ? `${inputId}-hint` : undefined} className="text-xs text-ash">{hint}</p>}
    </div>
  );
}

export function Card({
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-ivory rounded-[14px] apple-shadow transition-shadow duration-200",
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
  const valueTone =
    accent === "vermilion"
      ? "text-vermilion"
      : accent === "pine"
      ? "text-pine"
      : accent === "brass"
      ? "text-brass"
      : accent === "verdigris"
      ? "text-verdigris"
      : "text-ink";

  const inner = (
    <div
      className={cn(
        "bg-ivory rounded-[14px] p-5 apple-shadow",
        href && "apple-shadow-hover cursor-pointer"
      )}
    >
      <p className="text-xs font-medium text-ash">{label}</p>
      <p className={cn("font-display text-3xl font-semibold leading-none tracking-[-0.03em] mt-2 tabular-nums", valueTone)}>
        {value}
      </p>
      {sublabel && (
        <p className="text-xs text-umber mt-2 leading-snug">{sublabel}</p>
      )}
    </div>
  );

  if (href) return <Link href={href} className="block">{inner}</Link>;
  return inner;
}

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = status.toLowerCase();
  let dotColor = "bg-ash";
  let textColor = "text-umber";

  if (s.includes("unpublished") || s.includes("inactive")) {
    dotColor = "bg-ash";
    textColor = "text-umber";
  } else if (
    s.includes("reopen") ||
    s.includes("revision") ||
    s.includes("conflict") ||
    s.includes("tied") ||
    s === "tie" ||
    s.includes("failed") ||
    s.includes("incomplete")
  ) {
    dotColor = "bg-vermilion";
    textColor = "text-ink";
  } else if (
    s.includes("published") ||
    s.includes("submitted") ||
    s.includes("complete") ||
    s === "active" ||
    s.endsWith(" active") ||
    s.includes("verified") ||
    s.includes("revealed") ||
    s.includes("open")
  ) {
    dotColor = "bg-accent";
    textColor = "text-ink";
  } else if (
    s.includes("progress") ||
    s.includes("draft") ||
    s.includes("pending") ||
    s.includes("review insights") ||
    s.includes("results ready") ||
    s.includes("invited") ||
    s.includes("judging")
  ) {
    dotColor = "bg-brass-bright";
    textColor = "text-ink";
  } else if (s.includes("locked") || s.includes("archived") || s.includes("closed")) {
    dotColor = "bg-ink";
    textColor = "text-ink";
  } else if (s.includes("aligned") || s.includes("moderate") || s.includes("wide range")) {
    dotColor = "bg-verdigris";
    textColor = "text-ink";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[13px] font-medium whitespace-nowrap",
        textColor,
        className
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotColor)} />
      <span>{status}</span>
    </span>
  );
}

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
      : "bg-accent";

  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-xs">
          {label && <span className="text-umber font-medium">{label}</span>}
          {showPercent && (
            <span className="font-mono text-[11px] text-ink tabular-nums">
              {Math.round(pct)}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? "Progress"}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className="h-2 w-full bg-bone overflow-hidden rounded-full"
      >
        <div
          className={cn("h-full w-full origin-left rounded-full transition-transform duration-500 ease-out", fill)}
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>
    </div>
  );
}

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
      <span className="text-xs text-ash">Calculating deadline...</span>
    );
  }

  if (parts.isPast) {
    return (
      <span className="text-xs text-vermilion font-medium">
        {label ? `${label}: ` : ""}Cutoff passed ({timezone})
      </span>
    );
  }

  if (compact) {
    return (
      <span className="font-mono text-xs text-ink tabular-nums">
        {parts.days}d {String(parts.hours).padStart(2, "0")}h{" "}
        {String(parts.minutes).padStart(2, "0")}m{" "}
        <span className="text-ash font-sans">{timezone}</span>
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
        <p className="text-xs text-ash">
          {label} ({timezone})
        </p>
      )}
      <div className="inline-flex items-stretch bg-ivory rounded-[12px] apple-shadow-sm overflow-hidden divide-x divide-stone">
        {cells.map((c) => (
          <div key={c.unit} className="px-3.5 py-2 text-center min-w-[54px]">
            <div className="font-mono text-base font-medium leading-none text-ink tabular-nums">
              {String(c.val).padStart(2, "0")}
            </div>
            <div className="text-[11px] text-ash mt-1">{c.unit}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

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
      <div className="flex items-center justify-between bg-paper-soft border border-stone px-3.5 py-2.5 rounded-[9px]">
        <span className="text-xs font-medium text-umber">{label}</span>
        <span className="text-xs text-ash">Not provided</span>
      </div>
    );
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="group flex items-center justify-between gap-3 bg-ivory apple-shadow-sm apple-shadow-hover px-3.5 py-2.5 rounded-[9px]"
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink">{label}</p>
        <p className="font-mono text-[11px] text-ash truncate mt-0.5">{safe}</p>
        {note && <p className="text-[11px] text-umber mt-0.5">{note}</p>}
      </div>
      <ExternalLink className="h-3.5 w-3.5 text-ash group-hover:text-accent transition-colors shrink-0" />
    </a>
  );
}
