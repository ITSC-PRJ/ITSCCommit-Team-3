"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { toDateKey } from "@/components/profilePrefs";

interface DeadlinePickerProps {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  disallowPast?: boolean;
}

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const TIME_PRESETS = ["09:00", "12:00", "17:00", "20:00", "23:59"];
const MINUTE_OPTIONS = ["00", "15", "30", "45", "59"];

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function formatDateLabel(key: string): string {
  const dt = parseDateKey(key);
  const weekdayNames = ["CN", "Th 2", "Th 3", "Th 4", "Th 5", "Th 6", "Th 7"];
  const wd = weekdayNames[dt.getDay()];
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  return `${wd}, ${dd}/${mm}/${dt.getFullYear()}`;
}

export function DeadlinePicker({
  date,
  time,
  onDateChange,
  onTimeChange,
  disallowPast = false,
}: DeadlinePickerProps) {
  const [openPanel, setOpenPanel] = useState<"date" | "time" | null>(null);
  const [viewMonth, setViewMonth] = useState(() => {
    const dt = parseDateKey(date);
    return { year: dt.getFullYear(), month: dt.getMonth() };
  });
  const containerRef = useRef<HTMLDivElement>(null);

  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [selectedHour = "23", selectedMinute = "59"] = (time || "23:59").split(":");

  useEffect(() => {
    if (!openPanel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPanel(null);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenPanel(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [openPanel]);

  const calendarCells = useMemo(() => {
    const first = new Date(viewMonth.year, viewMonth.month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const prevMonthDays = new Date(viewMonth.year, viewMonth.month, 0).getDate();

    const cells: Array<{ key: string; day: number; currentMonth: boolean }> = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewMonth.year, viewMonth.month - 1, prevMonthDays - i);
      cells.push({ key: toDateKey(d), day: d.getDate(), currentMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewMonth.year, viewMonth.month, d);
      cells.push({ key: toDateKey(dt), day: d, currentMonth: true });
    }
    const rem = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= rem; d++) {
      const dt = new Date(viewMonth.year, viewMonth.month + 1, d);
      cells.push({ key: toDateKey(dt), day: d, currentMonth: false });
    }
    return cells;
  }, [viewMonth]);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const applyPresetDays = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    onDateChange(toDateKey(d));
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
    setOpenPanel(null);
  };

  const hours = useMemo(
    () => Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")),
    []
  );

  return (
    <div ref={containerRef} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-2 block text-xs font-medium text-ink-secondary">
            Ngày hạn <span className="text-[#e5484d]">*</span>
          </span>
          <button
            type="button"
            aria-expanded={openPanel === "date"}
            onClick={() => {
              const dt = parseDateKey(date);
              setViewMonth({ year: dt.getFullYear(), month: dt.getMonth() });
              setOpenPanel((p) => (p === "date" ? null : "date"));
            }}
            className={cn(
              "input-field flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-sm tabular-nums",
              openPanel === "date" && "border-accent-token bg-accent-soft"
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Calendar
                className={cn(
                  "h-4 w-4 shrink-0",
                  openPanel === "date" ? "text-accent-brand" : "text-ink-muted"
                )}
                strokeWidth={1.5}
              />
              <span className="truncate font-medium text-ink-primary">
                {date ? formatDateLabel(date) : "Chọn ngày"}
              </span>
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150",
                openPanel === "date" && "rotate-180 text-accent-brand"
              )}
              strokeWidth={1.5}
            />
          </button>
        </div>

        <div>
          <span className="mb-2 block text-xs font-medium text-ink-secondary">Giờ hạn</span>
          <button
            type="button"
            aria-expanded={openPanel === "time"}
            onClick={() => setOpenPanel((p) => (p === "time" ? null : "time"))}
            className={cn(
              "input-field flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-sm",
              openPanel === "time" && "border-accent-token bg-accent-soft"
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Clock
                className={cn(
                  "h-4 w-4 shrink-0",
                  openPanel === "time" ? "text-accent-brand" : "text-ink-muted"
                )}
                strokeWidth={1.5}
              />
              <span className="font-mono font-medium tabular-nums text-ink-primary">
                {time || "23:59"}
              </span>
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150",
                openPanel === "time" && "rotate-180 text-accent-brand"
              )}
              strokeWidth={1.5}
            />
          </button>
        </div>
      </div>

      {openPanel === "date" && (
        <div className="floating-panel space-y-3 rounded-xl p-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Hôm nay", days: 0 },
              { label: "Ngày mai", days: 1 },
              { label: "+3 ngày", days: 3 },
              { label: "+7 ngày", days: 7 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPresetDays(preset.days)}
                className="border-hairline bg-raised text-ink-secondary hover:border-accent-token hover:bg-accent-soft hover:text-accent-brand h-7 rounded-md border px-2.5 text-xs font-medium transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Tháng trước"
              className="border-hairline bg-raised text-ink-secondary hover:border-strong-token hover:text-ink-primary inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <span className="text-sm font-medium tabular-nums text-ink-primary">
              Tháng {viewMonth.month + 1}, {viewMonth.year}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Tháng sau"
              className="border-hairline bg-raised text-ink-secondary hover:border-strong-token hover:text-ink-primary inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-ink-muted">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="py-1">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              const isSelected = cell.key === date;
              const isToday = cell.key === todayKey;
              const isPast = disallowPast && cell.key < todayKey;
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={isPast}
                  onClick={() => {
                    onDateChange(cell.key);
                    setOpenPanel(null);
                  }}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors",
                    !cell.currentMonth && "opacity-35",
                    isPast && "cursor-not-allowed opacity-25",
                    isSelected
                      ? "bg-accent-brand border-accent-token border text-white dark:text-[#0c0816]"
                      : isToday
                      ? "border-accent-token bg-accent-soft text-accent-brand border"
                      : "hover:bg-raised hover:border-hairline border border-transparent text-ink-primary"
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {openPanel === "time" && (
        <div className="floating-panel space-y-3 rounded-xl p-4">
          <div className="flex flex-wrap gap-1.5">
            {TIME_PRESETS.map((preset) => {
              const active = time === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onTimeChange(preset);
                    setOpenPanel(null);
                  }}
                  className={cn(
                    "h-7 rounded-md border px-2.5 font-mono text-xs font-medium tabular-nums transition-colors",
                    active
                      ? "bg-accent-brand border-accent-token text-white dark:text-[#0c0816]"
                      : "border-hairline bg-raised text-ink-secondary hover:border-accent-token hover:bg-accent-soft hover:text-accent-brand"
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          <div className="border-hairline grid grid-cols-2 gap-3 border-t pt-3">
            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">Giờ</p>
              <div className="grid max-h-40 grid-cols-4 gap-1 overflow-y-auto pr-1">
                {hours.map((h) => {
                  const active = selectedHour === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => onTimeChange(`${h}:${selectedMinute}`)}
                      className={cn(
                        "h-8 rounded-md font-mono text-xs font-medium tabular-nums transition-colors",
                        active
                          ? "bg-accent-brand text-white dark:text-[#0c0816]"
                          : "bg-raised text-ink-secondary hover:bg-accent-soft hover:text-ink-primary"
                      )}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">Phút</p>
              <div className="grid grid-cols-2 gap-1.5">
                {MINUTE_OPTIONS.map((m) => {
                  const active = selectedMinute === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onTimeChange(`${selectedHour}:${m}`);
                        setOpenPanel(null);
                      }}
                      className={cn(
                        "h-9 rounded-md font-mono text-xs font-medium tabular-nums transition-colors",
                        active
                          ? "bg-accent-brand text-white dark:text-[#0c0816]"
                          : "bg-raised text-ink-secondary hover:bg-accent-soft hover:text-ink-primary"
                      )}
                    >
                      :{m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
