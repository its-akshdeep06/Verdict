"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

const WORDMARK = "VERDICT";
let introPlayedThisLoad = false;

interface VerdictIntroProps {
  onRevealStart?: () => void;
  onComplete?: () => void;
}

/** Snappy GSAP slide-up curtain intro on each full load of /. Click anywhere or press Escape to skip. */
export function VerdictIntro({ onRevealStart, onComplete }: VerdictIntroProps) {
  const [active, setActive] = useState(false);
  const curtainRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const exitingRef = useRef(false);
  const revealFiredRef = useRef(false);

  const fireRevealStart = useCallback(() => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    onRevealStart?.();
  }, [onRevealStart]);

  const dismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    introPlayedThisLoad = true;
    tlRef.current?.kill();
    fireRevealStart();

    const curtain = curtainRef.current;
    if (!curtain) {
      setActive(false);
      onComplete?.();
      return;
    }

    gsap.to(curtain, {
      yPercent: -100,
      duration: 0.42,
      ease: "expo.inOut",
      onComplete: () => {
        setActive(false);
        onComplete?.();
      },
    });
  }, [fireRevealStart, onComplete]);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      introPlayedThisLoad = true;
      fireRevealStart();
      onComplete?.();
      return;
    }
    if (!introPlayedThisLoad) {
      exitingRef.current = false;
      revealFiredRef.current = false;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive(true);
    } else {
      fireRevealStart();
      onComplete?.();
    }
  }, [fireRevealStart, onComplete]);

  useEffect(() => {
    if (!active) return;

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const blockScroll = (e: Event) => e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
      }
    };

    window.addEventListener("wheel", blockScroll, { passive: false });
    window.addEventListener("touchmove", blockScroll, { passive: false });
    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("wheel", blockScroll);
      window.removeEventListener("touchmove", blockScroll);
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [active, dismiss]);

  useGSAP(
    () => {
      if (!active || !curtainRef.current) return;

      const lockup = curtainRef.current.querySelector("[data-intro-lockup]");
      const letters = curtainRef.current.querySelectorAll("[data-intro-letter]");

      const tl = gsap.timeline({
        onComplete: () => {
          if (exitingRef.current) return;
          exitingRef.current = true;
          introPlayedThisLoad = true;
          setActive(false);
          onComplete?.();
        },
      });

      tl.fromTo(
        letters,
        { yPercent: 115 },
        { yPercent: 0, duration: 0.42, stagger: 0.026, ease: "power4.out" },
        0.04
      )
        .add(() => {
          fireRevealStart();
        }, "+=0.1")
        .to(
          lockup,
          { y: -22, opacity: 0.2, duration: 0.38, ease: "power3.inOut" },
          "<"
        )
        .to(
          curtainRef.current,
          { yPercent: -100, duration: 0.62, ease: "expo.inOut" },
          "<"
        );

      tlRef.current = tl;
    },
    { scope: curtainRef, dependencies: [active] }
  );

  if (!active) return null;

  return (
    <div
      ref={curtainRef}
      role="dialog"
      aria-modal="true"
      aria-label="Verdict"
      data-intro-overlay="true"
      onClick={dismiss}
      className="fixed inset-0 z-[100] bg-chamber text-chamber-ink flex items-center justify-center cursor-pointer select-none px-6"
    >
      <div data-intro-lockup className="flex flex-col items-center">
        <div
          aria-hidden="true"
          className="font-display font-semibold text-chamber-ink text-[clamp(2.8rem,8.8vw,6.4rem)] leading-[1.02] tracking-[-0.04em] flex items-center overflow-hidden pb-1"
        >
          {WORDMARK.split("").map((char, idx) => (
            <span key={`${char}-${idx}`} className="inline-block overflow-hidden">
              <span data-intro-letter className="inline-block">
                {char}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
