"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  motion,
  useInView,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

/** Short, calm route transition — never delays access to dashboards or forms. */
export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Purposeful scroll-triggered reveal for editorial storytelling sections. */
export function ScrollReveal({
  children,
  delay = 0,
  className,
  direction = "up",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  direction?: "up" | "left" | "right" | "none";
}) {
  const initialOffset =
    direction === "up"
      ? { y: 24, x: 0 }
      : direction === "left"
      ? { x: -24, y: 0 }
      : direction === "right"
      ? { x: 24, y: 0 }
      : { x: 0, y: 0 };

  return (
    <motion.div
      initial={{ opacity: 0, ...initialOffset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.56, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Crisp 2px vermilion reading progress hairline pinned across the viewport top. */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: "0% 50%" }}
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-vermilion z-[70] pointer-events-none"
    />
  );
}

/** Subtle scroll-linked parallax drift for editorial hero specimens. */
export function ParallaxDocket({
  children,
  className,
  distance = 28,
}: {
  children: React.ReactNode;
  className?: string;
  distance?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [distance, -distance]);

  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/** Staggered entrance container for structured card grids or rows. */
export function StaggerGroup({
  children,
  className,
  stagger = 0.07,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: stagger },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Smooth count-up numeral triggered once when scrolled into view. */
export function AnimatedMetric({
  value,
  suffix = "",
  prefix = "",
  pad = 0,
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  pad?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    const duration = 700;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      // easeOutQuart
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(Math.round(eased * value));
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [inView, value]);

  const formatted = pad > 0 ? String(display).padStart(pad, "0") : String(display);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * MANDATORY LANDING-PAGE FOOTER CURTAIN
 * Sits in normal DOM flow right behind the opaque content sheet (z-10) using
 * sticky bottom layering (z-0). As the user scrolls past the final content
 * section, the upper sheet lifts away and progressively reveals the chamber footer.
 * Fully keyboard-accessible, screen-reader safe, and reduced-motion friendly.
 */
export function FooterCurtain({
  content,
  footer,
}: {
  content: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="relative bg-chamber">
      <div className="relative z-10 bg-paper shadow-[0_32px_80px_-24px_rgba(0,0,0,0.65)]">
        {content}
      </div>
      <div className="relative md:sticky md:bottom-0 z-0 bg-chamber text-paper">
        {footer}
      </div>
    </div>
  );
}
