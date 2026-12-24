"use client";

import React from "react";
import { motion } from "framer-motion";

/** Instant, crisp entrance settle — content is always visible at rest. */
export function PageTransition({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.98, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Calm settle wrapper that never leaves content invisible waiting for scroll. */
export function ScrollReveal({
  children,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  direction?: "up" | "left" | "right" | "none";
}) {
  return <div className={className}>{children}</div>;
}

/** Preserved export without distracting red top scroll-progress chrome. */
export function ScrollProgressBar() {
  return null;
}

/** Clean pass-through wrapper without scroll-linked jitter. */
export function ParallaxDocket({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  distance?: number;
}) {
  return <div className={className}>{children}</div>;
}

/** Clean layout container for card grids. */
export function StaggerGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

/** Clean standard page + footer stack (no dark z-index curtain gimmick). */
export function FooterCurtain({
  content,
  footer,
}: {
  content: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <div className="flex-1">{content}</div>
      {footer}
    </div>
  );
}
