import React from "react";
import { PublicShell } from "@/components/layout/PublicShell";
import { ButtonLink } from "@/components/ui/Primitives";
import { Scale } from "lucide-react";

export default function NotFound() {
  return (
    <PublicShell>
      <div className="max-w-2xl mx-auto px-5 py-24 sm:py-32 text-center">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-vermilion border border-vermilion-border bg-vermilion-soft px-3 py-1 mb-6">
          <Scale className="h-3.5 w-3.5" />
          Error 404 · Unlisted Docket
        </div>
        <h1 className="font-editorial text-4xl sm:text-6xl font-semibold text-ink tracking-[-0.03em]">
          This record could not be found.
        </h1>
        <p className="text-base text-umber mt-4 max-w-md mx-auto leading-relaxed">
          The page you requested may have moved, never existed, or require an active
          event session.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/">Return Home</ButtonLink>
          <ButtonLink href="/events" variant="secondary">
            Explore Events
          </ButtonLink>
        </div>
      </div>
    </PublicShell>
  );
}
