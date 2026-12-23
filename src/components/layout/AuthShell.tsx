"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { PageTransition } from "@/components/ui/Motion";

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-paper">
      {/* Left Architectural Chamber Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-chamber text-paper bg-chamber-grid chamber-grain flex-col justify-between p-12 border-r border-chamber-rule">
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="group">
            <BrandMark tone="light" showTagline />
          </Link>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass-bright">
            Account access
          </p>
          <h2 className="font-editorial text-4xl font-medium leading-[1.08] tracking-[-0.025em] text-paper">
            One account. Clear boundaries across every role.
          </h2>
          <p className="text-sm text-stone/85 leading-relaxed">
            Participants enter Participant Workspace. Invited judges enter the Judge Workspace.
            Event organizers enter the Organizer Workspace. Elevated roles are never selectable on
            public registration forms.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 text-xs text-stone/75">
          <ShieldCheck className="h-4 w-4 text-brass-bright shrink-0" />
          <span>Client-side route guards guide UX; backend RLS enforces production security.</span>
        </div>
      </div>

      {/* Right Focused Auth Panel */}
      <div className="lg:col-span-7 flex flex-col justify-between px-5 sm:px-10 py-8 sm:py-12">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ash hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to VERDICT
          </Link>
          <div className="lg:hidden">
            <BrandMark tone="dark" size="sm" />
          </div>
        </div>

        <PageTransition className="w-full max-w-md mx-auto py-10 space-y-7">
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vermilion font-semibold">
              {eyebrow}
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.025em]">
              {title}
            </h1>
            <p className="text-sm text-umber leading-relaxed">{subtitle}</p>
          </div>
          {children}
        </PageTransition>

        <p className="text-center font-mono text-[10px] uppercase tracking-[0.12em] text-ash">
          Transparent Judging · Secure Results
        </p>
      </div>
    </div>
  );
}
