"use client";

import React, { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

type HeadingTag = "h1" | "h2" | "h3" | "p" | "div" | "span";

interface SplitRevealProps {
  text: string;
  as?: HeadingTag;
  className?: string;
  trigger?: "mount" | "scroll";
  ready?: boolean;
  delay?: number;
  stagger?: number;
  duration?: number;
}

/** React Bits SplitText-inspired masked word reveal powered by GSAP. */
export function SplitReveal({
  text,
  as = "h2",
  className = "",
  trigger = "scroll",
  ready = true,
  delay = 0,
  stagger = 0.045,
  duration = 0.72,
}: SplitRevealProps) {
  const containerRef = useRef<HTMLElement>(null);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const Tag = as as React.ElementType;

  useGSAP(
    () => {
      if (
        typeof window === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      const targets = containerRef.current?.querySelectorAll("[data-split-word]");
      if (!targets || targets.length === 0) return;

      if (trigger === "mount") {
        if (!ready) {
          gsap.set(targets, { yPercent: 112, opacity: 0.01 });
          return;
        }
        gsap.fromTo(
          targets,
          { yPercent: 112, opacity: 0.01 },
          {
            yPercent: 0,
            opacity: 1,
            duration,
            delay,
            stagger,
            ease: "power4.out",
            clearProps: "transform,opacity",
          }
        );
      } else {
        gsap.from(targets, {
          yPercent: 110,
          opacity: 0.01,
          duration,
          stagger,
          ease: "power4.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 86%",
            once: true,
          },
        });
      }
    },
    { scope: containerRef, dependencies: [text, trigger, ready, delay, stagger, duration] }
  );

  return (
    <Tag ref={containerRef} className={className}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span className="inline-block overflow-hidden align-bottom pb-[0.09em] -mb-[0.09em]">
            <span data-split-word className="inline-block">
              {word}
            </span>
          </span>
          {idx < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}
