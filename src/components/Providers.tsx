"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import { VerdictProvider } from "@/context/VerdictContext";
import { ToastProvider } from "@/components/ui/Toast";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <VerdictProvider>
        <ToastProvider>{children}</ToastProvider>
      </VerdictProvider>
    </MotionConfig>
  );
}
