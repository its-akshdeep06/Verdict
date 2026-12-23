"use client";

import React from "react";
import { Search, Inbox, AlertTriangle, Lock, CalendarClock } from "lucide-react";
import { cn } from "@/lib/formatters";
import { Button, ButtonLink } from "./Primitives";

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  ariaLabel,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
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
        aria-label={ariaLabel ?? placeholder}
        className="w-full bg-ivory border border-stone-strong rounded-lg pl-9 pr-3.5 py-2 text-sm text-ink placeholder:text-ash/75 transition-all duration-150 hover:border-umber/60 focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
      />
    </div>
  );
}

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
    <div role="region" aria-label="Scrollable data table" tabIndex={0} className="w-full overflow-x-auto border border-stone bg-ivory rounded-xl shadow-[0_1px_0_rgba(20,18,16,0.03)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20">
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
              onClick={onRowClick ? (event) => {
                const target = event.target;
                if (target instanceof Element && target.closest("a,button,input,select,textarea,[role=button]")) return;
                onRowClick(row);
              } : undefined}
              onKeyDown={onRowClick ? (event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onRowClick(row);
                }
              } : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              className={cn(
                "transition-all duration-150",
                onRowClick && "cursor-pointer hover:bg-paper-soft hover:shadow-[inset_3px_0_0_#B53224] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink/20"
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
         Workspace access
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

export function PublicPageSkeleton({ type }: { type: "event" | "results" }) {
  const label = type === "event" ? "Loading event details" : "Loading published results";

  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-0">
      <div className="bg-paper-soft border-b border-stone">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-10 sm:h-12 w-3/4 max-w-3xl" />
          <Skeleton className="h-4 w-full max-w-2xl" />
          <div className="flex flex-wrap gap-5 pt-2">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </div>
      {type === "event" ? (
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
          <div className="lg:hidden mb-10 rounded-xl border border-stone bg-ivory p-6 space-y-4">
            <div className="flex justify-between gap-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-5 w-28 rounded-full" /></div>
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 space-y-12">
              <section className="space-y-4"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div></section>
              <section className="space-y-4"><Skeleton className="h-3 w-20" /><Skeleton className="h-8 w-56" /><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><Skeleton className="h-36" /><Skeleton className="h-36" /></div></section>
              <section className="space-y-4"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-64" /><Skeleton className="h-52 w-full" /></section>
            </div>
            <aside className="hidden lg:block lg:col-span-4"><Skeleton className="h-[380px] w-full rounded-xl" /></aside>
          </div>
        </div>
      ) : (
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5"><Skeleton className="h-48" /><Skeleton className="h-48" /><Skeleton className="h-48" /></div>
          <div className="space-y-4"><div className="flex justify-between gap-4"><Skeleton className="h-7 w-56" /><Skeleton className="h-9 w-32" /></div><Skeleton className="h-64 w-full rounded-xl" /></div>
        </div>
      )}
      <span className="sr-only">{label}…</span>
    </div>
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
