'use client';

import React, { useState } from 'react';
import { Check, Copy, AlertTriangle, CheckCircle2, Clock, CircleDashed, Eye } from 'lucide-react';
import { cn } from '@/components/crowflow/utils';
import { useAppStore } from '@/components/crowflow/store';
import type { ProjectStatus, ReportStatus, SystemRole, TaskStatus } from '@/components/crowflow/types';

export function ProjectStatusBadge({ status, overdue }: { status: ProjectStatus; overdue?: boolean }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-raised border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-ink-primary">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.5} aria-hidden="true" />
        Hoàn thành
      </span>
    );
  }
  if (overdue) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent border border-accent px-2.5 py-1 text-xs font-medium text-white dark:text-[#0b0d14]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        Quá hạn
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft border border-[var(--accent-border)] px-2.5 py-1 text-xs font-medium text-accent">
      <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      Đang thực hiện
    </span>
  );
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  if (status === 'Hoàn thành') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-raised border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-ink-primary">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={1.5} aria-hidden="true" />
        Hoàn thành
      </span>
    );
  }
  if (status === 'Chờ kiểm tra') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft border border-[var(--accent-border)] px-2.5 py-1 text-xs font-medium text-accent">
        <Eye className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        Chờ kiểm tra
      </span>
    );
  }
  if (status === 'Đang làm') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft border border-[var(--accent-border)] px-2.5 py-1 text-xs font-medium text-accent">
        <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        Đang làm
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-raised border border-hairline px-2.5 py-1 text-xs font-medium text-ink-secondary">
      <CircleDashed className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      Đã giao
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center rounded-full bg-raised border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-ink-primary">
        Đã duyệt
      </span>
    );
  }
  if (status === 'needs_revision') {
    return (
      <span className="inline-flex items-center rounded-full bg-accent border border-accent px-2.5 py-1 text-xs font-medium text-white dark:text-[#0b0d14]">
        Cần bổ sung
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-accent-soft border border-[var(--accent-border)] px-2.5 py-1 text-xs font-medium text-accent">
      Chờ duyệt
    </span>
  );
}

export function RoleBadge({ role }: { role: SystemRole }) {
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center rounded-full bg-accent-soft border border-[var(--accent-border)] px-2.5 py-1 text-xs font-medium text-accent">
        Admin
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-raised border border-hairline px-2.5 py-1 text-xs font-medium text-ink-secondary">
      Member
    </span>
  );
}

export function UpdatedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-[#16a34a]/10 dark:bg-[#4cc38a]/14 border border-[#16a34a]/25 dark:border-[#4cc38a]/30 px-2.5 py-1 text-xs font-medium text-[#15803d] dark:text-[#7edba9]',
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a] dark:bg-[#4cc38a]" aria-hidden="true" />
      Mới cập nhật
    </span>
  );
}

export function ProjectCodeChip({
  code,
  className,
  showHint = false,
}: {
  code: string;
  className?: string;
  showHint?: boolean;
}) {
  const { addToast } = useAppStore();
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard fallback ignored gracefully
    }
    setCopied(true);
    addToast({
      title: `Đã sao chép mã ${code}`,
      description: 'Dán vào Zalo Bot để tra cứu hoặc cập nhật dự án',
      variant: 'success',
    });
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Sao chép mã ${code} cho Zalo Bot`}
      aria-label={`Sao chép mã dự án ${code}`}
      className={cn(
        'keycap-code inline-flex h-9 sm:h-7 items-center gap-1.5 rounded-full px-3 sm:px-2.5 font-mono text-xs font-medium tabular-nums cursor-pointer',
        'transition-[background-color,border-color,color,transform] duration-150 ease-calm active:scale-[0.98]',
        copied
          ? 'border-[var(--accent-border)] bg-accent-soft text-accent'
          : 'text-ink-primary hover:border-[var(--border-strong)]',
        className
      )}
    >
      <span translate="no">{code}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
      )}
      {showHint && <span className="font-sans text-xs font-normal text-ink-muted">Zalo Bot</span>}
    </button>
  );
}

export function Avatar({
  name,
  color,
  avatarUrl,
  size = 'md',
  className,
}: {
  name: string;
  color: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0
      ? 'CF'
      : parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();

  const sizeMap = {
    xs: 'h-6 w-6 text-[11px]',
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-sm',
  };

  const pixelSizeMap = {
    xs: 24,
    sm: 28,
    md: 36,
    lg: 48,
  };

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        width={pixelSizeMap[size]}
        height={pixelSizeMap[size]}
        loading="lazy"
        className={cn(
          'rounded-full object-cover border border-hairline shrink-0',
          sizeMap[size],
          className
        )}
      />
    );
  }

  return (
    <span
      title={name}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-medium text-white shrink-0 select-none ring-1 ring-white/10',
        sizeMap[size],
        className
      )}
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}
