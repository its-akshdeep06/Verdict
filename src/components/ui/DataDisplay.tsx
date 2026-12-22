"use client";

import React from "react";
import { Search, Inbox, AlertTriangle, Lock, CalendarClock } from "lucide-react";
import { cn } from "@/lib/formatters";
import { Button, ButtonLink } from "./Primitives";

/* ---------------- SEARCH INPUT ---------------- */
export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full sm:max-w-xs", className)}>
      <Search className="h-4 w-4 text-ash absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-ivory border border-stone-strong rounded-lg pl-9 pr-3.5 py-2 text-sm text-ink placeholder:text-ash/75 transition-all duration-150 hover:border-umber/60 focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
      />
    </div>
  );
}

/* ---------------- FILTER BAR ---------------- */
export function FilterBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col md:flex-row md:items-center justify-between gap-3 py-3 border-b border-stone",
        className
      )}
    >
      {children}
    </div>
  );
}

/* ---------------- DATA TABLE ---------------- */
export interface Column<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  onRowClick,
  emptyTitle = "No records match",
  emptyDescription = "Adjust your search or filters to see more results.",
}: {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        compact
      />
    );
  }

  return (
    <div className="w-full overflow-x-auto border border-stone bg-ivory rounded-xl shadow-[0_1px_0_rgba(20,18,16,0.03)]">
      <table className="w-full text-left border-collapse min-w-[640px]">
        <thead>
          <tr className="border-b border-stone bg-paper-soft">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  "px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ash whitespace-nowrap",
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone/75">
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "transition-all duration-150",
                onRowClick && "cursor-pointer hover:bg-paper-soft hover:shadow-[inset_3px_0_0_#B53224]"
              )}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn("px-4 py-3.5 text-sm text-ink align-middle", col.className)}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- STATES ---------------- */
export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
  compact = false,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "border border-dashed border-stone-strong bg-paper-soft rounded-xl flex flex-col items-center justify-center text-center",
        compact ? "px-6 py-10" : "px-8 py-16"
      )}
    >
      <div className="h-11 w-11 border border-stone bg-ivory flex items-center justify-center rounded-xl mb-4 shadow-xs">
        <Icon className="h-5 w-5 text-umber" />
      </div>
      <h3 className="font-editorial text-xl font-semibold text-ink">{title}</h3>
      <p className="text-sm text-umber max-w-md mt-1.5 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something interrupted this view",
  description = "Please try reloading or return to your workspace.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="border border-vermilion-border bg-vermilion-soft/50 rounded-xl p-8 text-center flex flex-col items-center">
      <AlertTriangle className="h-6 w-6 text-vermilion mb-3" />
      <h3 className="font-editorial text-xl font-semibold text-ink">{title}</h3>
      <p className="text-sm text-umber mt-1.5 max-w-md">{description}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-5">
          Try Again
        </Button>
      )}
    </div>
  );
}

export function AccessDenied({
  title = "Access Restricted",
  description = "You do not have permission to open this record inside the selected event.",
  backHref = "/",
  backLabel = "Return to safe page",
}: {
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="max-w-xl mx-auto my-12 border border-stone bg-ivory p-8 sm:p-10 rounded-2xl shadow-sm">
      <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-vermilion border border-vermilion-border bg-vermilion-soft px-3 py-1 rounded-full mb-5">
        <Lock className="h-3 w-3" />
         Chamber Access Guard
      </div>
      <h1 className="font-editorial text-3xl font-semibold text-ink tracking-[-0.02em]">
        {title}
      </h1>
      <p className="text-sm text-umber mt-3 leading-relaxed">{description}</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <ButtonLink href={backHref}>{backLabel}</ButtonLink>
        <ButtonLink href="/events" variant="secondary">
          Explore Events
        </ButtonLink>
      </div>
    </div>
  );
}

export function NoEventSelected() {
  return (
    <EmptyState
      icon={CalendarClock}
      title="Select an event to continue"
      description="Event-specific records—teams, submissions, assignments, and evaluations—require an active hackathon context."
      action={<ButtonLink href="/events">Browse Events</ButtonLink>}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse bg-bone rounded-lg", className)}
    />
  );
}
