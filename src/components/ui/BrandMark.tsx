import { cn } from "@/lib/formatters";

interface BrandMarkProps {
  tone?: "dark" | "light";
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Minimal geometric Verdict balance-scale emblem. */
export function BrandLogoMark({
  tone = "dark",
  size = "md",
  className,
}: {
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = size === "sm" ? 26 : size === "lg" ? 40 : 30;
  const stroke =
    tone === "light" ? "var(--color-chamber-ink)" : "var(--color-ink)";
  const surfaceFill =
    tone === "light" ? "var(--color-chamber-elevated)" : "var(--color-ivory)";
  const borderStroke =
    tone === "light" ? "var(--color-chamber-rule)" : "var(--color-stone-strong)";
  const pivotFill =
    tone === "light" ? "var(--color-accent-signal)" : "var(--color-accent)";

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn(
        "shrink-0 rounded-[8px]",
        tone === "dark" && "apple-shadow-sm",
        className
      )}
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill={surfaceFill}
        stroke={borderStroke}
        strokeWidth="1.25"
      />
      <path
        d="M16 8.5V23M11.5 23.5H20.5"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M8.5 11.5H23.5"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M9.2 12L7.1 17.4H11.3L9.2 12ZM22.8 12L20.7 17.4H24.9L22.8 12Z"
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="11.5" r="2.2" fill={pivotFill} />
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
            "font-display font-semibold tracking-[-0.03em]",
            size === "sm" ? "text-[16px]" : size === "lg" ? "text-[22px]" : "text-[18px]",
            tone === "light" ? "text-chamber-ink" : "text-ink"
          )}
        >
          Verdict
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-[11px] mt-1 font-normal",
              tone === "light" ? "text-chamber-muted" : "text-ash"
            )}
          >
            Independent hackathon judging
          </span>
        )}
      </span>
    </span>
  );
}
