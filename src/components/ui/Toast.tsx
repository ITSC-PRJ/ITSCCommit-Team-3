'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { cn } from '@/components/crowflow/utils';

export function ToastContainer() {
  const { toasts, dismissToast } = useAppStore();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-24 lg:bottom-5 left-4 z-[60] flex w-[calc(100vw-2rem)] sm:max-w-sm flex-col gap-2 pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'error'
            ? AlertCircle
            : Info;
        const iconColor =
          toast.variant === 'error'
            ? 'text-[#dc2626] dark:text-[#e5484d]'
            : 'text-accent';

        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto floating-panel rounded-xl px-4 py-3 flex items-start gap-3 animate-fade-up'
            )}
          >
            <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', iconColor)} strokeWidth={1.5} aria-hidden="true" />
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
              className="inline-flex h-8 w-8 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary hover:bg-raised transition-colors"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
