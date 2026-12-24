"use client";

import React from "react";
import { cn } from "@/lib/utils";

export type ActionButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ActionButtonSize = "sm" | "md" | "lg";

export interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ActionButtonVariant, string> = {
  primary: "btn-primary",
  secondary:
    "bg-raised text-ink-primary border border-hairline hover:border-strong-token shadow-[inset_0_1px_0_var(--inner-highlight)]",
  ghost:
    "bg-transparent text-ink-secondary hover:text-ink-primary hover:bg-raised border border-transparent",
  danger:
    "bg-[#dc2626]/10 text-[#b91c1c] dark:bg-[#e5484d]/15 dark:text-[#fca5a5] border border-[#dc2626]/30 dark:border-[#e5484d]/35 hover:bg-[#dc2626]/15 dark:hover:bg-[#e5484d]/25",
};

const sizeClasses: Record<ActionButtonSize, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-9 px-4 text-sm rounded-lg gap-2",
  lg: "h-11 px-5 text-sm rounded-lg gap-2",
};

export const ActionButton = React.forwardRef<HTMLButtonElement, ActionButtonProps>(
  (
    {
      className,
      variant = "secondary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "ease-calm inline-flex cursor-pointer select-none items-center justify-center whitespace-nowrap font-medium",
          "transition-[transform,opacity,background-color,border-color,color] duration-150",
          "active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)]",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);

ActionButton.displayName = "ActionButton";
