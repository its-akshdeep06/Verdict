import React from "react";
import { cn } from "@/lib/formatters";

interface BrandMarkProps {
  tone?: "dark" | "light";
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Architectural balanced-seal monogram for VERDICT — zero generic sparkles or medieval clip art. */
export function BrandLogoMark({
  tone = "dark",
  size = "md",
  className,
}: {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = size === "sm" ? 22 : size === "lg" ? 34 : 26;
  const stroke = tone === "light" ? "#F5F1E8" : "#141210";
  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 transition-transform duration-300 group-hover:rotate-[-3deg]", className)}
    >
      <rect x="2" y="2" width="28" height="28" rx="6" stroke={stroke} strokeWidth="2" />
      <path d="M8.5 9.5L16 23L23.5 9.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="9.5" r="2.2" fill="#B53224" />
    </svg>
  );
}

export function BrandMark({
  tone = "dark",
  showTagline = false,
  size = "md",
  className,
}: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <BrandLogoMark tone={tone} size={size} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-editorial font-bold tracking-[0.14em] uppercase",
            size === "sm" ? "text-sm" : size === "lg" ? "text-2xl" : "text-[17px]",
            tone === "light" ? "text-paper" : "text-ink"
          )}
        >
          Verdict
        </span>
        {showTagline && (
          <span
            className={cn(
              "font-mono text-[9px] uppercase tracking-[0.2em] mt-1",
              tone === "light" ? "text-stone" : "text-ash"
            )}
          >
            Transparent Judging
          </span>
        )}
      </span>
    </span>
  );
}
