'use client';

import React, { useEffect, useState } from 'react';
import { Timer, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { cn, formatDateTimeVN, getDeadlineUrgency } from '@/components/crowflow/utils';

interface CountdownBarProps {
  deadlineISO: string;
  createdAtISO?: string;
  isCompleted?: boolean;
  label?: string;
  compact?: boolean;
}

function splitDuration(ms: number) {
  const abs = Math.abs(ms);
  const totalSec = Math.floor(abs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    days,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export function CountdownBar({
  deadlineISO,
  createdAtISO,
  isCompleted = false,
  label = 'Thời gian còn lại tới deadline',
  compact = false,
}: CountdownBarProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const targetMs = new Date(deadlineISO).getTime();
  const diffMs = nowMs !== null ? targetMs - nowMs : 0;
  const urgency =
    nowMs !== null
      ? getDeadlineUrgency(deadlineISO, nowMs, isCompleted)
      : isCompleted
      ? 'completed'
      : 'calm';

  const windowStart = createdAtISO
    ? new Date(createdAtISO).getTime()
    : targetMs - 7 * 86400000;
  const totalSpan = Math.max(targetMs - windowStart, 3600000);
  const fillPercent =
    urgency === 'completed' || urgency === 'overdue'
      ? 100
      : nowMs === null
      ? 0
      : Math.min(100, Math.max(6, Math.round(((nowMs - windowStart) / totalSpan) * 100)));

  const palette = {
    completed: {
      bar: 'progress-fill opacity-65',
      text: 'text-ink-primary',
      badge: 'bg-raised border-[var(--border-strong)]',
      statusText: 'Đã hoàn thành',
      Icon: CheckCircle2,
    },
    overdue: {
      bar: 'progress-fill',
      text: 'text-accent',
      badge: 'bg-accent border-accent !text-white dark:!text-[#0b0d14]',
      statusText: 'Đã quá hạn',
      Icon: AlertTriangle,
    },
    critical: {
      bar: 'progress-fill',
      text: 'text-accent',
      badge: 'bg-accent border-accent !text-white dark:!text-[#0b0d14]',
      statusText: 'Rất gấp',
      Icon: AlertTriangle,
    },
    warning: {
      bar: 'progress-fill',
      text: 'text-accent',
      badge: 'bg-accent-soft border-[var(--accent-border)]',
      statusText: 'Sắp đến hạn',
      Icon: Clock,
    },
    calm: {
      bar: 'progress-fill opacity-85',
      text: 'text-ink-primary',
      badge: 'bg-accent-soft border-[var(--accent-border)] text-accent',
      statusText: 'Ổn định',
      Icon: Timer,
    },
  }[urgency];

  const Icon = palette.Icon;
  const dur = splitDuration(diffMs);

  return (
    <div
      className={cn(
        'rounded-xl border border-hairline bg-raised',
        compact ? 'p-3' : 'p-4'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium',
              palette.badge,
              palette.text
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            {palette.statusText}
          </span>
          <span className="text-xs text-ink-muted">{label}</span>
        </div>
        <span className="text-xs text-ink-secondary tabular-nums">
          Hạn: {formatDateTimeVN(deadlineISO)}
        </span>
      </div>

      <div className={cn('mt-3 flex flex-wrap items-baseline justify-between gap-2', palette.text)}>
        {nowMs === null ? (
          <p className="font-mono text-xl font-medium tabular-nums text-ink-muted">
            -- ngày --:--:--
          </p>
        ) : urgency === 'completed' ? (
          <p className="text-sm font-medium">
            Mục tiêu đã chốt hoàn tất
          </p>
        ) : (
          <div className="flex items-center gap-2 font-mono tabular-nums">
            {urgency === 'overdue' && (
              <span className="font-sans text-xs font-medium">Trễ</span>
            )}
            <span
              className={cn(
                compact ? 'text-base' : 'text-xl',
                'inline-flex items-baseline gap-1 rounded-lg border border-hairline bg-card px-2 py-0.5 font-medium'
              )}
            >
              <span>{dur.days}</span>
              <span className="font-sans text-xs font-normal text-ink-muted">ngày</span>
            </span>
            <span
              className={cn(
                compact ? 'text-base' : 'text-xl',
                'inline-flex items-center rounded-lg border border-hairline bg-card px-2 py-0.5 font-medium'
              )}
            >
              {dur.hours}:{dur.minutes}:{dur.seconds}
            </span>
          </div>
        )}
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {fillPercent}% quỹ thời gian
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-card border border-hairline">
        <div
          className={cn(
            'h-full w-full origin-left rounded-full transition-[transform,background-color] duration-300 ease-calm',
            palette.bar
          )}
          style={{ transform: `scaleX(${fillPercent / 100})` }}
        />
      </div>
    </div>
  );
}
