"use client";

import React from "react";
import { ThemeProvider } from "@/components/ThemeContext";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import { ToastContainer } from "@/components/ui/Toast";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <div className="relative flex min-h-dvh flex-col">
        <AmbientBackdrop />
        <div className="relative z-[2] flex flex-1 flex-col">{children}</div>
        <ToastContainer />
      </div>
    </ThemeProvider>
  );
}
