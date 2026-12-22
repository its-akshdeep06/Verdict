import React from "react";
import { cn } from "@/lib/formatters";

interface BrandMarkProps {
  tone?: "dark" | "light";
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Architectural balance-scale mark for VERDICT — crisp geometric weighing scales with a vermilion fulcrum. */
export function BrandLogoMark({
  tone = "dark",
  size = "md",
  className,
}: {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = size === "sm" ? 24 : size === "lg" ? 36 : 28;
  const stroke = tone === "light" ? "#F5F1E8" : "#141210";
  const subtleFill = tone === "light" ? "rgba(245,241,232,0.08)" : "rgba(20,18,16,0.04)";
  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {/* Rounded outer architectural frame */}
      <rect
        x="1.75"
        y="1.75"
        width="28.5"
        height="28.5"
        rx="7"
        fill={subtleFill}
        stroke={stroke}
        strokeWidth="1.75"
      />
      {/* Central pillar & grounded pedestal */}
      <path
        d="M16 7.5V23.5M11.5 24.5H20.5"
        stroke={stroke}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      {/* Tilting balance beam + suspended weighing pans */}
      <g className="origin-[16px_10.5px] transition-transform duration-500 ease-out group-hover:rotate-[-6deg]">
        <path
          d="M7.5 10.5H24.5"
          stroke={stroke}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Left pan chains & bowl */}
        <path
          d="M8.5 10.8L6.2 17.5M8.5 10.8L10.8 17.5"
          stroke={stroke}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M5.6 17.5C5.6 19.3 6.9 20.4 8.5 20.4C10.1 20.4 11.4 19.3 11.4 17.5H5.6Z"
          fill={stroke}
        />
        {/* Right pan chains & bowl */}
        <path
          d="M23.5 10.8L21.2 17.5M23.5 10.8L25.8 17.5"
          stroke={stroke}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M20.6 17.5C20.6 19.3 21.9 20.4 23.5 20.4C25.1 20.4 26.4 19.3 26.4 17.5H20.6Z"
          fill={stroke}
        />
      </g>
      {/* Vermilion balance fulcrum */}
      <circle cx="16" cy="10.5" r="2.1" fill="#B53224" stroke={tone === "light" ? "#12100E" : "#FFFDF9"} strokeWidth="0.9" />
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
