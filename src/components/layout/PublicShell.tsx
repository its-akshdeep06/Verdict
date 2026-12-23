"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ButtonLink } from "@/components/ui/Primitives";
import { FooterCurtain, ScrollProgressBar } from "@/components/ui/Motion";
import { useVerdict } from "@/context/VerdictContext";
import { getHomeRouteForRole, getWorkspaceName } from "@/lib/routes";
import { cn } from "@/lib/formatters";

export function PublicHeader() {
  const pathname = usePathname();
  const { currentUser, currentRole, events } = useVerdict();
  const [mobileOpen, setMobileOpen] = useState(false);

  const publishedEvent =
    events.find((e) => e.status === "Published") ?? events[0];

  const navItems = [
    { href: "/events", label: "Explore Events" },
    { href: "/#how-it-works", label: "How It Works" },
    {
      href: publishedEvent ? `/events/${publishedEvent.slug}/results` : "/events",
      label: "Results",
    },
  ];

  return (
    <header className="sticky top-0 z-50 bg-paper/92 backdrop-blur-md border-b border-stone">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-4">
        <Link href="/" className="group shrink-0 focus-visible:outline-offset-4">
          <BrandMark tone="dark" />
        </Link>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8">
          {navItems.map((item) => {
            const active =
              item.href === "/events"
                ? pathname === "/events"
                : item.href.includes("/results")
                ? pathname.includes("/results")
                : false;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "editorial-link text-[13px] font-medium tracking-[0.01em] transition-colors py-1",
                  active ? "text-ink font-semibold" : "text-umber hover:text-ink"
                )}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[2px] h-[2px] bg-vermilion rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {currentUser ? (
            currentRole ? (
              <ButtonLink href={getHomeRouteForRole(currentRole)} size="sm">
                Enter {getWorkspaceName(currentRole)}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/events" size="sm">
                Explore Events
                <ArrowUpRight className="h-3.5 w-3.5" />
              </ButtonLink>
            )
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Sign In
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Register
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          className="md:hidden h-10 w-10 flex items-center justify-center border border-stone bg-ivory hover:border-ink rounded-lg text-ink transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden border-t border-stone bg-ivory"
          >
            <div className="px-5 py-5 flex flex-col gap-3">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-medium text-ink py-2 border-b border-stone/60"
                >
                  {item.label}
                </Link>
              ))}
              <div className="flex flex-col gap-2.5 pt-3">
                {currentUser ? (
                  <ButtonLink
                    href={currentRole ? getHomeRouteForRole(currentRole) : "/events"}
                    onClick={() => setMobileOpen(false)}
                  >
                    {currentRole ? `Enter ${getWorkspaceName(currentRole)}` : "Explore Events"}
                  </ButtonLink>
                ) : (
                  <>
                    <ButtonLink
                      href="/login"
                      variant="secondary"
                      onClick={() => setMobileOpen(false)}
                    >
                      Sign In
                    </ButtonLink>
                    <ButtonLink
                      href="/register"
                      onClick={() => setMobileOpen(false)}
                    >
                      Register as Participant
                    </ButtonLink>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export function PublicFooter() {
  const { events, currentUser } = useVerdict();
  const featured = events.slice(0, 3);
  const publishedEvent = events.find((e) => e.status === "Published") ?? events[0];

  return (
    <footer className="bg-chamber text-paper chamber-grain overflow-hidden border-t border-chamber-rule">
      <div className="relative z-10 max-w-[1360px] mx-auto px-5 sm:px-8 pt-12 sm:pt-16 pb-8">
        {/* Top editorial row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10 border-b border-chamber-rule">
          <div className="lg:col-span-5 space-y-5">
            <BrandMark tone="light" showTagline size="md" />
            <p className="font-editorial text-2xl sm:text-3xl leading-[1.2] text-paper/95 max-w-md tracking-[-0.02em]">
              Transparent and secure judgement for every team that builds.
            </p>
            <p className="text-sm text-stone/80 leading-relaxed max-w-sm">
              Structured submissions, independent blind review, neutral Evaluation
              Insights, and organizer-approved leaderboards—inside one accountable platform.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-sm">
            <div className="space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-brass-bright">
                Platform
              </p>
              <ul className="space-y-2.5 text-stone/90">
                <li>
                  <Link href="/" className="hover:text-paper transition-colors">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link href="/events" className="hover:text-paper transition-colors">
                    Explore Events
                  </Link>
                </li>
                <li>
                  <Link href="/#how-it-works" className="hover:text-paper transition-colors">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link href={currentUser ? "/events" : "/login"} className="hover:text-paper transition-colors">
                    {currentUser ? "Explore Events" : "Sign In"}
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-paper transition-colors">
                    Register
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-brass-bright">
                Active & Published
              </p>
              <ul className="space-y-2.5 text-stone/90">
                {featured.map((evt) => (
                  <li key={evt.id}>
                    <Link
                      href={`/events/${evt.slug}`}
                      className="hover:text-paper transition-colors block leading-snug"
                    >
                      {evt.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={publishedEvent ? `/events/${publishedEvent.slug}/results` : "/events"}
                    className="hover:text-paper transition-colors text-brass-bright"
                  >
                    Hall of Champions →
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 col-span-2 sm:col-span-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-brass-bright">
                Chamber Desk
              </p>
              <ul className="space-y-2.5 text-stone/90">
                <li>
                  <a
                    href="mailto:chamber@verdict.platform"
                    className="hover:text-paper transition-colors"
                  >
                    chamber@verdict.platform
                  </a>
                </li>
                <li>
                  <Link href="/#transparency" className="hover:text-paper transition-colors">
                    Judging Charter
                  </Link>
                </li>
                <li className="text-stone/60">Privacy & Retention</li>
                <li className="text-stone/60">Terms of Participation</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Monumental editorial wordmark */}
        <div className="py-7 sm:py-8 border-b border-chamber-rule select-none overflow-hidden">
          <div className="flex items-end justify-between gap-4">
            <p className="font-editorial font-bold uppercase tracking-[0.06em] text-paper/[0.94] leading-[0.82] text-[clamp(3.4rem,13vw,9.8rem)]">
              Verdict<span className="text-vermilion">.</span>
            </p>
            <div className="hidden md:flex flex-col items-end text-right pb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-stone/70">
                Record Ref.
              </span>
              <span className="font-mono text-xs text-paper/85 mt-1">
                VERDICT-CHAMBER-V1
              </span>
            </div>
          </div>
        </div>

        {/* Legal & architecture disclosure bar */}
        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-stone/65">
          <p>© {new Date().getFullYear()} VERDICT Platform. Every project deserves a fair verdict.</p>
          <p>Transparent Judging · Secure Results</p>
        </div>
      </div>
    </footer>
  );
}

export function PublicShell({
  children,
  useCurtain = false,
}: {
  children: React.ReactNode;
  useCurtain?: boolean;
}) {
  if (useCurtain) {
    return (
      <>
        <ScrollProgressBar />
        <FooterCurtain
          content={
            <div className="min-h-screen flex flex-col bg-paper">
              <PublicHeader />
              <main className="flex-1">{children}</main>
            </div>
          }
          footer={<PublicFooter />}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <ScrollProgressBar />
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
