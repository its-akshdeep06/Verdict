"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, ArrowUpRight, Menu, X } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ButtonLink } from "@/components/ui/Primitives";
import { Magnet } from "@/components/motion/Magnet";
import { gsap, useGSAP } from "@/lib/gsap";
import { useVerdict } from "@/context/VerdictContext";
import { getHomeRouteForRole, getWorkspaceName } from "@/lib/routes";
import { cn } from "@/lib/formatters";
import { SHOWCASE_EVENTS } from "@/lib/showcaseEvents";

function PublicHeader() {
  const pathname = usePathname();
  const { currentUser, currentRole, publicEvents: events } = useVerdict();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  const sourceEvents = events.length > 0 ? events : SHOWCASE_EVENTS;
  const publishedEvent = sourceEvents.find((event) => event.status === "Published");

  const navItems = [
    { href: "/events", label: "Hackathons" },
    { href: "/#how-it-works", label: "How it works" },
    {
      href: publishedEvent
        ? `/events/${publishedEvent.slug}/results`
        : "/events?filter=published",
      label: "Results",
    },
  ];

  return (
    <header className="sticky top-0 z-50 bg-paper/85 backdrop-blur-xl">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-[64px] flex items-center justify-between gap-4">
        <Link href="/" className="shrink-0 focus-visible:outline-offset-4">
          <BrandMark tone="dark" />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8"
        >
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
                  "relative text-[14px] transition-colors py-1",
                  active
                    ? "text-ink font-medium"
                    : "text-umber hover:text-ink font-normal"
                )}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-1 h-[2px] bg-accent rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          {currentUser ? (
            currentRole ? (
              <ButtonLink href={getHomeRouteForRole(currentRole)} size="sm">
                Open {getWorkspaceName(currentRole)}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/events" size="sm">
                Explore hackathons
                <ArrowUpRight className="h-3.5 w-3.5" />
              </ButtonLink>
            )
          ) : (
            <>
              <Link
                href="/login"
                className="text-[14px] font-medium text-umber hover:text-ink transition-colors px-2 py-1.5"
              >
                Sign in
              </Link>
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
          aria-controls="public-mobile-navigation"
          className="md:hidden h-10 w-10 flex items-center justify-center bg-ivory border border-stone-strong rounded-[9px] text-ink apple-shadow-sm cursor-pointer"
        >
          {mobileOpen ? (
            <X className="h-4.5 w-4.5" />
          ) : (
            <Menu className="h-4.5 w-4.5" />
          )}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0.9, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.9, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            id="public-mobile-navigation"
            role="region"
            aria-label="Mobile navigation"
            className="md:hidden border-t border-stone bg-ivory"
          >
            <div className="px-5 py-4 flex flex-col gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-[15px] font-medium text-ink py-2.5 border-b border-stone/70"
                >
                  {item.label}
                </Link>
              ))}
              <div className="flex flex-col gap-2 pt-4">
                {currentUser ? (
                  <ButtonLink
                    href={
                      currentRole ? getHomeRouteForRole(currentRole) : "/events"
                    }
                    onClick={() => setMobileOpen(false)}
                  >
                    {currentRole
                      ? `Open ${getWorkspaceName(currentRole)}`
                      : "Explore hackathons"}
                  </ButtonLink>
                ) : (
                  <>
                    <ButtonLink
                      href="/login"
                      variant="secondary"
                      onClick={() => setMobileOpen(false)}
                    >
                      Sign in
                    </ButtonLink>
                    <ButtonLink
                      href="/register"
                      onClick={() => setMobileOpen(false)}
                    >
                      Create account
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

function PublicFooter() {
  const { publicEvents: events, currentUser } = useVerdict();
  const footerRef = useRef<HTMLElement>(null);
  const sourceEvents = events.length > 0 ? events : SHOWCASE_EVENTS;
  const featured = sourceEvents.filter((event) => event.featured).slice(0, 3);
  const publishedEvent = sourceEvents.find((event) => event.status === "Published");

  useGSAP(
    () => {
      if (
        typeof window === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      const wordmark = footerRef.current?.querySelector("[data-footer-wordmark]");
      if (!wordmark) return;

      gsap.fromTo(
        wordmark,
        { y: 42 },
        {
          y: 0,
          ease: "none",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top bottom",
            end: "bottom bottom",
            scrub: 0.6,
          },
        }
      );
    },
    { scope: footerRef }
  );

  return (
    <footer
      ref={footerRef}
      className="bg-chamber text-chamber-ink pt-16 sm:pt-24 pb-10 sm:pb-12 overflow-hidden"
    >
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8">
        <div className="overflow-hidden pb-6 sm:pb-10">
          <h2
            data-footer-wordmark
            className="font-display font-semibold text-chamber-ink text-[clamp(3.8rem,16vw,14rem)] leading-[0.84] tracking-[-0.045em] select-none"
          >
            VERDICT
          </h2>
        </div>

        <div className="pt-10 sm:pt-12 border-t border-chamber-rule grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[18px] sm:text-[20px] text-chamber-ink font-medium leading-snug max-w-sm">
              Independent hackathon judging and verified results.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href="/events" variant="accent" size="md">
                Explore hackathons
              </ButtonLink>
              <ButtonLink href="/register" variant="outlineLight" size="md">
                Create account
              </ButtonLink>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-[14px]">
            <div className="space-y-3">
              <p className="text-[12px] font-medium text-chamber-muted">
                Platform
              </p>
              <ul className="space-y-2.5 text-chamber-ink/90">
                <li>
                  <Link href="/" className="hover:text-accent-signal transition-colors">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link href="/events" className="hover:text-accent-signal transition-colors">
                    Hackathons
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#how-it-works"
                    className="hover:text-accent-signal transition-colors"
                  >
                    How it works
                  </Link>
                </li>
                <li>
                  <Link
                    href={currentUser ? "/events" : "/login"}
                    className="hover:text-accent-signal transition-colors"
                  >
                    {currentUser ? "Browse events" : "Sign in"}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[12px] font-medium text-chamber-muted">
                Workspaces
              </p>
              <ul className="space-y-2.5 text-chamber-ink/90">
                <li>
                  <Link href="/register" className="hover:text-accent-signal transition-colors">
                    Participant Workspace
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-accent-signal transition-colors">
                    Judge Workspace
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-accent-signal transition-colors">
                    Organizer Workspace
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <p className="text-[12px] font-medium text-chamber-muted">
                Events
              </p>
              <ul className="space-y-2.5 text-chamber-ink/90">
                {featured.length > 0 ? (
                  featured.map((event) => (
                    <li key={event.id}>
                      <Link
                        href={`/events/${event.slug}`}
                        className="hover:text-accent-signal transition-colors block leading-snug"
                      >
                        {event.name}
                      </Link>
                    </li>
                  ))
                ) : (
                  <li>
                    <Link
                      href="/events"
                      className="hover:text-accent-signal transition-colors"
                    >
                      Public directory
                    </Link>
                  </li>
                )}
                {publishedEvent && (
                  <li>
                    <Link
                      href={`/events/${publishedEvent.slug}/results`}
                      className="text-accent-signal hover:underline transition-colors"
                    >
                      Published results
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 pt-6 border-t border-chamber-rule flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] text-chamber-muted">
          <p suppressHydrationWarning>© {new Date().getFullYear()} Verdict</p>

          <Magnet strength={0.2}>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="inline-flex items-center gap-1.5 text-chamber-ink/85 hover:text-accent-signal transition-colors cursor-pointer"
            >
              <span>Back to top</span>
              <ArrowUp className="h-4 w-4" />
            </button>
          </Magnet>
        </div>
      </div>
    </footer>
  );
}

export function PublicShell({
  children,
}: {
  children: React.ReactNode;
  headerTone?: "dark" | "light";
  useCurtain?: boolean;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
