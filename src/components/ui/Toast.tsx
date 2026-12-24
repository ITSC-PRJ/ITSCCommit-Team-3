"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useTheme } from "@/components/ThemeContext";
import { cn } from "@/lib/utils";

export function ToastContainer() {
  const { toasts, dismissToast } = useTheme();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-24 left-4 z-[60] flex w-[calc(100vw-2rem)] flex-col gap-2 sm:max-w-sm lg:bottom-5"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "error"
            ? AlertCircle
            : Info;
        const iconColor =
          toast.variant === "error" ? "text-[#dc2626] dark:text-[#e5484d]" : "text-accent-brand";

        return (
          <div
            key={toast.id}
            role="status"
            className="floating-panel animate-fade-up pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3"
          >
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", iconColor)} strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink-primary">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-ink-secondary">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Đóng thông báo"
              className="hover:bg-raised inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:text-ink-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
