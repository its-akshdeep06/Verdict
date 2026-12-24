"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { PageTransition } from "@/components/ui/Motion";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-paper">
      <div className="hidden lg:flex lg:col-span-5 bg-chamber text-chamber-ink flex-col justify-between p-12 border-r border-chamber-rule">
        <Link href="/" className="w-fit">
          <BrandMark tone="light" showTagline />
        </Link>

        <div className="space-y-5 max-w-md">
          <h2 className="font-display text-4xl font-semibold leading-[1.04] tracking-[-0.03em] text-chamber-ink">
            Every role stays in its own workspace
          </h2>
          <p className="text-[15px] text-chamber-muted leading-relaxed">
            Participants manage teams and submissions in Participant Workspace,
            judges score independently in Judge Workspace, and organizers run
            the event from Organizer Workspace.
          </p>
        </div>

        <p className="text-xs text-chamber-muted">
          Permissions enforced on the server via Supabase RLS.
        </p>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-between px-5 sm:px-10 py-6 sm:py-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-umber hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Verdict</span>
          </Link>
          <div className="lg:hidden">
            <BrandMark tone="dark" size="sm" />
          </div>
        </div>

        <PageTransition className="w-full max-w-[440px] mx-auto my-5">
          <div className="bg-ivory rounded-[18px] p-6 sm:p-8 apple-shadow space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.03em]">
                {title}
              </h1>
              <p className="text-sm text-umber leading-relaxed">{subtitle}</p>
            </div>
            {children}
          </div>
        </PageTransition>

        <p className="text-center text-xs text-ash">
          Independent hackathon judging
        </p>
      </div>
    </div>
  );
}
