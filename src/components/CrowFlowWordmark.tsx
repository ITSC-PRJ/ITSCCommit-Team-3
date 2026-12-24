"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface CrowFlowWordmarkProps {
  className?: string;
}

/**
 * Brand wordmark: solid crisp "Crow" + italic cyan-indigo-violet gradient "Flow"
 * with subtle idle shimmer and cursor-tracking glow.
 */
export function CrowFlowWordmark({ className }: CrowFlowWordmarkProps) {
  const flowRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);

  const handleMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (e.pointerType === "touch") return;
    const el = flowRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0) return;
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    el.style.setProperty("--mx", `${pct.toFixed(1)}%`);
    if (!hovered) setHovered(true);
  };

  return (
    <span
      onPointerMove={handleMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      className={cn("inline-flex select-none items-baseline font-semibold tracking-tight", className)}
    >
      <span className="text-ink-primary">Crow</span>
      <span ref={flowRef} className="relative inline-block font-bold italic">
        <span className="wordmark-flow inline-block pr-[0.2em]">Flow</span>
        <span
          aria-hidden="true"
          className={cn(
            "wordmark-flow-idle pointer-events-none absolute inset-0 inline-block select-none pr-[0.2em] transition-opacity duration-200",
            hovered ? "opacity-0" : "opacity-60"
          )}
        >
          Flow
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "wordmark-flow-spot pointer-events-none absolute inset-0 inline-block select-none pr-[0.2em] transition-opacity duration-200",
            hovered ? "opacity-100" : "opacity-0"
          )}
        >
          Flow
        </span>
      </span>
    </span>
  );
}
