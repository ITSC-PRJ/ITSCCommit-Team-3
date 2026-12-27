'use client';

import React from 'react';
import { cn } from '@/components/crowflow/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary:
    'bg-raised text-ink-primary border border-hairline hover:border-[var(--border-strong)] shadow-[inset_0_1px_0_var(--inner-highlight)]',
  ghost:
    'bg-transparent text-ink-secondary hover:text-ink-primary hover:bg-raised border border-transparent',
  danger:
    'bg-[#dc2626]/10 text-[#dc2626] dark:bg-[#e5484d]/15 dark:text-[#f19ca0] border border-[#dc2626]/25 dark:border-[#e5484d]/30 hover:bg-[#dc2626]/15 dark:hover:bg-[#e5484d]/20',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-10 sm:min-h-0 sm:h-8 px-3.5 sm:px-3 text-xs rounded-lg gap-1.5',
  md: 'min-h-11 sm:min-h-0 sm:h-9 px-4 text-sm rounded-lg gap-2',
  lg: 'min-h-11 h-11 px-5 text-sm rounded-lg gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      children,
      type = 'button',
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
          'inline-flex items-center justify-center whitespace-nowrap font-medium cursor-pointer select-none',
          'transition-[transform,opacity,background-color,border-color,color] duration-150 ease-calm',
          'active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span
            className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
