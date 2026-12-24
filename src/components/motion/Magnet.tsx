"use client";

import React, { useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

interface MagnetProps {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}

/** React Bits Magnet-inspired pointer pull powered by GSAP quickTo. */
export function Magnet({
  children,
  strength = 0.22,
  className = "inline-block",
}: MagnetProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const node = ref.current;
      if (
        !node ||
        typeof window === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const moveX = gsap.quickTo(node, "x", { duration: 0.35, ease: "power3.out" });
      const moveY = gsap.quickTo(node, "y", { duration: 0.35, ease: "power3.out" });

      const onMove = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        const rect = node.getBoundingClientRect();
        moveX((event.clientX - (rect.left + rect.width / 2)) * strength);
        moveY((event.clientY - (rect.top + rect.height / 2)) * strength);
      };

      const onLeave = () => {
        moveX(0);
        moveY(0);
      };

      node.addEventListener("pointermove", onMove);
      node.addEventListener("pointerleave", onLeave);

      return () => {
        node.removeEventListener("pointermove", onMove);
        node.removeEventListener("pointerleave", onLeave);
      };
    },
    { scope: ref, dependencies: [strength] }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
