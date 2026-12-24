"use client";

import React from "react";
import { Search, Inbox, AlertTriangle, Lock, CalendarClock } from "lucide-react";
import { cn } from "@/lib/formatters";
import { Button, ButtonLink } from "./Primitives";

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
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
        className="w-full bg-ivory border border-stone-strong rounded-[9px] pl-9 pr-3.5 py-2 text-sm text-ink placeholder:text-ash/80 transition-[border-color,box-shadow] duration-150 hover:border-umber/50 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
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
    <div
      role="region"
      aria-label="Scrollable data table"
      tabIndex={0}
      className="w-full overflow-x-auto bg-ivory rounded-[14px] apple-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
    >
      <table className="w-full text-left border-collapse min-w-[640px]">
        <thead>
          <tr className="border-b border-stone bg-paper-soft">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  "px-4 py-3 text-xs font-medium text-ash whitespace-nowrap",
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone/80">
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={
                onRowClick
                  ? (event) => {
                      const target = event.target;
                      if (
                        target instanceof Element &&
                        target.closest("a,button,input,select,textarea,[role=button]")
                      )
                        return;
                      onRowClick(row);
                    }
                  : undefined
              }
              onKeyDown={
                onRowClick
                  ? (event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              className={cn(
                "transition-colors duration-150",
                onRowClick &&
                  "cursor-pointer hover:bg-paper-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/25"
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
        "bg-ivory rounded-[16px] apple-shadow flex flex-col items-center justify-center text-center",
        compact ? "px-6 py-10" : "px-8 py-16"
      )}
    >
      <div className="h-11 w-11 bg-bone flex items-center justify-center rounded-[12px] mb-4">
        <Icon className="h-5 w-5 text-umber" />
      </div>
      <h3 className="text-lg font-semibold text-ink tracking-[-0.02em]">{title}</h3>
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
    <div className="bg-ivory border border-vermilion-border rounded-[16px] apple-shadow p-8 text-center flex flex-col items-center">
      <div className="h-11 w-11 bg-vermilion-soft rounded-[12px] flex items-center justify-center mb-3">
        <AlertTriangle className="h-5 w-5 text-vermilion" />
      </div>
      <h3 className="text-lg font-semibold text-ink tracking-[-0.02em]">{title}</h3>
      <p className="text-sm text-umber mt-1.5 max-w-md">{description}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-5">
          Try again
        </Button>
      )}
    </div>
  );
}

export function AccessDenied({
  title = "Access restricted",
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
    <div className="max-w-xl mx-auto my-12 bg-ivory p-8 sm:p-10 rounded-[18px] apple-shadow">
      <div className="h-11 w-11 bg-vermilion-soft rounded-[12px] flex items-center justify-center mb-5">
        <Lock className="h-5 w-5 text-vermilion" />
      </div>
      <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
        {title}
      </h1>
      <p className="text-sm text-umber mt-3 leading-relaxed">{description}</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <ButtonLink href={backHref}>{backLabel}</ButtonLink>
        <ButtonLink href="/events" variant="secondary">
          Explore events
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
      description="Event-specific records such as teams, submissions, assignments, and evaluations require an active hackathon context."
      action={<ButtonLink href="/events">Browse events</ButtonLink>}
    />
  );
}

export function PublicPageSkeleton({ type }: { type: "event" | "results" }) {
  const label = type === "event" ? "Loading event details" : "Loading published results";

  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-0">
      <div className="bg-paper-soft border-b border-stone">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 sm:h-12 w-3/4 max-w-3xl" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
      </div>
      {type === "event" ? (
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-8">
              <Skeleton className="h-48 w-full rounded-[16px]" />
              <Skeleton className="h-56 w-full rounded-[16px]" />
            </div>
            <aside className="hidden lg:block lg:col-span-4">
              <Skeleton className="h-[340px] w-full rounded-[16px]" />
            </aside>
          </div>
        </div>
      ) : (
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Skeleton className="h-44 rounded-[14px]" />
            <Skeleton className="h-44 rounded-[14px]" />
            <Skeleton className="h-44 rounded-[14px]" />
          </div>
          <Skeleton className="h-64 w-full rounded-[14px]" />
        </div>
      )}
      <span className="sr-only">{label}...</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse bg-bone rounded-[9px]", className)}
    />
  );
}
