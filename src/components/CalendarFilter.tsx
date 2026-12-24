"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Task } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { toDateKey } from "@/components/profilePrefs";

export interface DateFilterValue {
  mode: "single" | "range";
  start: string | null;
  end: string | null;
  preset?: "today" | "next7" | "overdue" | null;
}

interface CalendarFilterProps {
  tasks: Task[];
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
}

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const MONTH_NAMES = [
  "Tháng 1",
  "Tháng 2",
  "Tháng 3",
  "Tháng 4",
  "Tháng 5",
  "Tháng 6",
  "Tháng 7",
  "Tháng 8",
  "Tháng 9",
  "Tháng 10",
  "Tháng 11",
  "Tháng 12",
];

function formatShortVN(key: string): string {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

export function CalendarFilter({ tasks, value, onChange }: CalendarFilterProps) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [nowMs, setNowMs] = useState(0);
  const [todayKey, setTodayKey] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const now = new Date();
    setNowMs(now.getTime());
    setTodayKey(toDateKey(now));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const dotsByDate = useMemo(() => {
    const map = new Map<string, { active: number; completed: number; overdue: number }>();
    for (const t of tasks) {
      const d = new Date(t.deadline);
      if (Number.isNaN(d.getTime())) continue;
      const key = toDateKey(d);
      const curr = map.get(key) ?? { active: 0, completed: 0, overdue: 0 };
      if (t.status === "Hoàn thành") {
        curr.completed++;
      } else if (nowMs > 0 && d.getTime() < nowMs) {
        curr.overdue++;
      } else {
        curr.active++;
      }
      map.set(key, curr);
    }
    return map;
  }, [tasks, nowMs]);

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
    if (value.preset === "today") return "Hôm nay";
    if (value.preset === "next7") return "7 ngày tới";
    if (value.preset === "overdue") return "Quá hạn";
    if (value.start && value.end && value.mode === "range") {
      return `${formatShortVN(value.start)} – ${formatShortVN(value.end)}`;
    }
    if (value.start) return formatShortVN(value.start);
    return "Lọc deadline";
  }, [value]);

  const handleDayClick = (key: string) => {
    if (value.mode === "single") {
      onChange({ mode: "single", start: key, end: null, preset: null });
      return;
    }
    if (!value.start || (value.start && value.end)) {
      onChange({ mode: "range", start: key, end: null, preset: null });
      return;
    }
    if (key < value.start) {
      onChange({ mode: "range", start: key, end: value.start, preset: null });
    } else {
      onChange({ mode: "range", start: value.start, end: key, preset: null });
    }
  };

  const applyPreset = (preset: "today" | "next7" | "overdue") => {
    const now = new Date();
    if (preset === "today") {
      const k = toDateKey(now);
      onChange({ mode: "single", start: k, end: null, preset: "today" });
    } else if (preset === "next7") {
      const end = new Date(now.getTime() + 7 * 86400000);
      onChange({ mode: "range", start: toDateKey(now), end: toDateKey(end), preset: "next7" });
    } else {
      onChange({ mode: "single", start: null, end: null, preset: "overdue" });
    }
    setOpen(false);
  };

  const clearFilter = () => {
    onChange({ mode: value.mode, start: null, end: null, preset: null });
    setOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={cn(
            "inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border px-3 text-sm font-medium transition-colors duration-150",
            hasFilter
              ? "active-step"
              : "bg-card-solid border-hairline text-ink-secondary hover:border-strong-token hover:text-ink-primary"
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
          <span className="tabular-nums">{triggerLabel}</span>
        </button>
        {hasFilter && (
          <button
            type="button"
            onClick={clearFilter}
            aria-label="Xóa bộ lọc lịch"
            className="bg-card-solid border-hairline hover:border-strong-token inline-flex h-10 w-10 items-center justify-center rounded-lg border text-ink-muted transition-colors hover:text-ink-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Lọc công việc theo lịch deadline"
          className="floating-panel absolute right-0 z-50 mt-2 w-[320px] max-w-[calc(100vw-2rem)] rounded-2xl p-4"
        >
          <div className="bg-raised border-hairline mb-3 grid grid-cols-2 gap-1 rounded-xl border p-1">
            <button
              type="button"
              onClick={() =>
                onChange({ mode: "single", start: null, end: null, preset: null })
              }
              className={cn(
                "h-8 rounded-lg text-xs font-medium transition-colors",
                value.mode === "single"
                  ? "bg-card-solid border-strong-token border text-ink-primary"
                  : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              Một ngày
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({ mode: "range", start: null, end: null, preset: null })
              }
              className={cn(
                "h-8 rounded-lg text-xs font-medium transition-colors",
                value.mode === "range"
                  ? "bg-card-solid border-strong-token border text-ink-primary"
                  : "text-ink-secondary hover:text-ink-primary"
              )}
            >
              Khoảng ngày
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            {(
              [
                { id: "today", label: "Hôm nay" },
                { id: "next7", label: "7 ngày tới" },
                { id: "overdue", label: "Quá hạn" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={cn(
                  "h-7 rounded-md border px-2 text-xs font-medium transition-colors",
                  value.preset === preset.id
                    ? "active-step"
                    : "border-hairline bg-raised text-ink-secondary hover:text-ink-primary"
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
              className="hover:bg-raised inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:text-ink-primary"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <span className="text-sm font-medium tabular-nums text-ink-primary">
              {MONTH_NAMES[viewDate.getMonth()]} {viewDate.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() =>
                setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))
              }
              aria-label="Tháng sau"
              className="hover:bg-raised inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-secondary hover:text-ink-primary"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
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
                value.mode === "range" &&
                value.start &&
                value.end &&
                cell.key > value.start &&
                cell.key < value.end;
              const isToday = Boolean(todayKey) && cell.key === todayKey;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => handleDayClick(cell.key)}
                  className={cn(
                    "relative flex h-9 flex-col items-center justify-center rounded-lg text-xs tabular-nums transition-colors",
                    !cell.currentMonth && "opacity-35",
                    isStart || isEnd
                      ? "btn-primary font-medium"
                      : inRange
                      ? "bg-accent-soft text-ink-primary"
                      : isToday
                      ? "border-accent-token bg-raised border font-medium text-ink-primary"
                      : "hover:bg-raised text-ink-secondary hover:text-ink-primary"
                  )}
                >
                  <span>{cell.day}</span>
                  {dots && (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {dots.overdue > 0 && (
                        <span
                          className={cn(
                            "h-1 w-1 rounded-full",
                            isStart || isEnd ? "bg-current" : "bg-[#dc2626] dark:bg-[#e5484d]"
                          )}
                        />
                      )}
                      {dots.active > 0 && (
                        <span
                          className={cn(
                            "h-1 w-1 rounded-full",
                            isStart || isEnd ? "bg-current" : "bg-accent-brand opacity-70"
                          )}
                        />
                      )}
                      {dots.completed > 0 && (
                        <span
                          className={cn(
                            "h-1 w-1 rounded-full",
                            isStart || isEnd ? "bg-current" : "bg-[var(--text-muted)] opacity-60"
                          )}
                        />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="border-hairline mt-3 flex items-center justify-between border-t pt-3 text-xs text-ink-muted">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#dc2626] dark:bg-[#e5484d]" />
                Quá hạn
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="bg-accent-brand h-1.5 w-1.5 rounded-full opacity-70" />
                Đang mở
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
