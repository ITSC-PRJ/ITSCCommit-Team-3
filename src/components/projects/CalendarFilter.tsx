'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Project } from '@/components/crowflow/types';
import { cn, toDateKey } from '@/components/crowflow/utils';

export interface DateFilterValue {
  mode: 'single' | 'range';
  start: string | null;
  end: string | null;
  preset?: 'today' | 'next7' | 'overdue' | null;
}

interface CalendarFilterProps {
  projects: Project[];
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const MONTH_YEAR_FMT = new Intl.DateTimeFormat('vi-VN', {
  month: 'long',
  year: 'numeric',
});

function formatMonthYear(date: Date): string {
  const raw = MONTH_YEAR_FMT.format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatShortVN(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}

export function CalendarFilter({ projects, value, onChange }: CalendarFilterProps) {
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [todayKey, setTodayKey] = useState('');
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const now = Date.now();
    setNowMs(now);
    setTodayKey(toDateKey(new Date(now)));
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevFocused = triggerRef.current;
    const raf = window.requestAnimationFrame(() => dialogRef.current?.focus());
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        prevFocused?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const dotsByDate = useMemo(() => {
    const map = new Map<string, { active: number; completed: number; overdue: number }>();
    for (const p of projects) {
      const d = new Date(p.deadline);
      if (Number.isNaN(d.getTime())) continue;
      const key = toDateKey(d);
      const curr = map.get(key) ?? { active: 0, completed: 0, overdue: 0 };
      if (p.status === 'completed') {
        curr.completed++;
      } else if (nowMs !== null && d.getTime() < nowMs) {
        curr.overdue++;
      } else {
        curr.active++;
      }
      map.set(key, curr);
    }
    return map;
  }, [projects, nowMs]);

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ key: string; day: number; currentMonth: boolean }> = [];

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({ key: toDateKey(d), day: d.getDate(), currentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ key: toDateKey(d), day, currentMonth: true });
    }
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(year, month + 1, nextDay++);
      cells.push({ key: toDateKey(d), day: d.getDate(), currentMonth: false });
    }
    return cells;
  }, [viewDate]);

  const hasFilter = Boolean(value.start || value.end || value.preset);

  const triggerLabel = useMemo(() => {
    if (value.preset === 'today') return 'Hôm nay';
    if (value.preset === 'next7') return '7 ngày tới';
    if (value.preset === 'overdue') return 'Quá hạn';
    if (value.start && value.end && value.mode === 'range') {
      return `${formatShortVN(value.start)} – ${formatShortVN(value.end)}`;
    }
    if (value.start) return formatShortVN(value.start);
    return 'Lọc deadline';
  }, [value]);

  const handleDayClick = (key: string) => {
    if (value.mode === 'single') {
      onChange({ mode: 'single', start: key, end: null, preset: null });
      return;
    }
    if (!value.start || (value.start && value.end)) {
      onChange({ mode: 'range', start: key, end: null, preset: null });
      return;
    }
    if (key < value.start) {
      onChange({ mode: 'range', start: key, end: value.start, preset: null });
    } else {
      onChange({ mode: 'range', start: value.start, end: key, preset: null });
    }
  };

  const applyPreset = (preset: 'today' | 'next7' | 'overdue') => {
    const now = new Date();
    if (preset === 'today') {
      const k = toDateKey(now);
      onChange({ mode: 'single', start: k, end: null, preset: 'today' });
    } else if (preset === 'next7') {
      const end = new Date(now.getTime() + 7 * 86400000);
      onChange({ mode: 'range', start: toDateKey(now), end: toDateKey(end), preset: 'next7' });
    } else {
      onChange({ mode: 'single', start: null, end: null, preset: 'overdue' });
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const clearFilter = () => {
    onChange({ mode: value.mode, start: null, end: null, preset: null });
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="relative" ref={containerRef}>
      <div className="flex items-center gap-2">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={cn(
            'inline-flex h-11 sm:h-10 flex-1 sm:flex-initial items-center justify-start gap-2 rounded-lg border px-3 text-sm font-medium transition-colors duration-150 whitespace-nowrap',
            hasFilter
              ? 'active-step'
              : 'bg-card border-hairline text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)]'
          )}
        >
          <CalendarIcon className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="tabular-nums">{triggerLabel}</span>
        </button>
        {hasFilter && (
          <button
            type="button"
            onClick={clearFilter}
            aria-label="Xóa bộ lọc lịch"
            className="inline-flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-card text-ink-muted hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-label="Lọc dự án theo lịch deadline"
          className="absolute left-0 right-0 mt-2 z-50 w-full sm:left-auto sm:right-0 sm:w-[320px] sm:max-w-[calc(100vw-2rem)] floating-panel rounded-2xl p-4 overscroll-contain outline-none"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-raised border border-hairline p-1">
            <button
              type="button"
              onClick={() =>
                onChange({ mode: 'single', start: null, end: null, preset: null })
              }
              className={cn(
                'h-10 sm:h-8 rounded-lg text-xs font-medium transition-colors',
                value.mode === 'single'
                  ? 'bg-card text-ink-primary border border-[var(--border-strong)]'
                  : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              Một ngày
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({ mode: 'range', start: null, end: null, preset: null })
              }
              className={cn(
                'h-10 sm:h-8 rounded-lg text-xs font-medium transition-colors',
                value.mode === 'range'
                  ? 'bg-card text-ink-primary border border-[var(--border-strong)]'
                  : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              Khoảng ngày
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {(
              [
                { id: 'today', label: 'Hôm nay' },
                { id: 'next7', label: '7 ngày tới' },
                { id: 'overdue', label: 'Quá hạn' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={cn(
                  'h-9 sm:h-7 rounded-md border px-3 sm:px-2 text-xs font-medium transition-colors',
                  value.preset === preset.id
                    ? 'active-step'
                    : 'border-hairline bg-raised/60 text-ink-secondary hover:text-ink-primary'
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))
              }
              aria-label="Tháng trước"
              className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-raised hover:text-ink-primary"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <span className="text-sm font-medium text-ink-primary tabular-nums">
              {formatMonthYear(viewDate)}
            </span>
            <button
              type="button"
              onClick={() =>
                setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))
              }
              aria-label="Tháng sau"
              className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-md text-ink-secondary hover:bg-raised hover:text-ink-primary"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="py-1 text-xs font-medium text-ink-muted">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              const dots = dotsByDate.get(cell.key);
              const isStart = value.start === cell.key;
              const isEnd = value.end === cell.key;
              const inRange =
                value.mode === 'range' &&
                value.start &&
                value.end &&
                cell.key > value.start &&
                cell.key < value.end;
              const isToday = cell.key === todayKey;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => handleDayClick(cell.key)}
                  className={cn(
                    'relative flex h-10 sm:h-9 flex-col items-center justify-center rounded-lg text-xs tabular-nums transition-colors',
                    !cell.currentMonth && 'opacity-35',
                    isStart || isEnd
                      ? 'btn-primary font-medium'
                      : inRange
                      ? 'bg-accent-soft text-ink-primary'
                      : isToday
                      ? 'border border-[var(--accent-border)] bg-raised text-ink-primary font-medium'
                      : 'text-ink-secondary hover:bg-raised hover:text-ink-primary'
                  )}
                >
                  <span>{cell.day}</span>
                  {dots && (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {dots.overdue > 0 && (
                        <span className={cn('h-1 w-1 rounded-full', isStart || isEnd ? 'bg-current' : 'bg-accent')} />
                      )}
                      {dots.active > 0 && (
                        <span className={cn('h-1 w-1 rounded-full', isStart || isEnd ? 'bg-current' : 'bg-accent opacity-55')} />
                      )}
                      {dots.completed > 0 && (
                        <span className={cn('h-1 w-1 rounded-full', isStart || isEnd ? 'bg-current' : 'bg-[var(--text-muted)] opacity-60')} />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-xs text-ink-muted">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                Quá hạn
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-accent opacity-55" />
                Đang làm
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)] opacity-60" />
                Xong
              </span>
            </div>
            {hasFilter && (
              <button
                type="button"
                onClick={clearFilter}
                className="font-medium text-ink-secondary hover:text-ink-primary"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
