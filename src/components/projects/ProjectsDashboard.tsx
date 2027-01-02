'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  X,
  ArrowDownWideNarrow,
  LayoutGrid,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Link2,
  Check,
} from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import {
  cn,
  isTaskCompletedAndExpired,
  sortProjects,
  stripVietnameseTones,
  summarizeActiveProjectsWarning,
  toDateKey,
} from '@/components/crowflow/utils';
import { Button } from '@/components/ui/CrowButton';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { useSpringIndicator } from '@/components/ui/useSpringIndicator';
import { ProjectCard } from './ProjectCard';
import { CalendarFilter, type DateFilterValue } from './CalendarFilter';
import { CreateProjectModal } from './CreateProjectModal';
import { MessagesCenter } from './MessagesCenter';

interface WeekDayItem {
  key: string;
  weekday: string;
  dayNum: number;
  isToday: boolean;
  hasDeadline: boolean;
}

function WeekDayStrip({
  days,
  dateFilter,
  onSelectDay,
}: {
  days: WeekDayItem[];
  dateFilter: DateFilterValue;
  onSelectDay: (dayKey: string, isCurrentlySelected: boolean) => void;
}) {
  const selectedIdx =
    dateFilter.mode === 'single' && dateFilter.start
      ? days.findIndex((d) => d.key === dateFilter.start)
      : -1;
  const todayIdx = days.findIndex((d) => d.isToday);
  const activeIdx = selectedIdx >= 0 ? selectedIdx : todayIdx;

  const { containerRef, pillRef, registerItem, pulsePress } = useSpringIndicator(
    activeIdx,
    days.length,
    { stiffness: 380, damping: 26, maxStretch: 0.12 }
  );

  if (days.length === 0) {
    return (
      <div
        className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-2"
        role="group"
        aria-label="Lọc nhanh deadline trong tuần"
      >
        {Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            className="h-14 rounded-2xl bg-[var(--hero-chip-bg)]"
            aria-hidden="true"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-2 select-none"
      role="group"
      aria-label="Lọc nhanh deadline trong tuần"
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 left-0 z-[1] rounded-2xl bg-[var(--hero-today-bg)] shadow-sm',
          selectedIdx >= 0 && 'ring-2 ring-white/50'
        )}
        style={{ opacity: 0 }}
      />
      {days.map((day, idx) => {
        const isSelected = dateFilter.mode === 'single' && dateFilter.start === day.key;
        const highlighted = activeIdx === idx;
        return (
          <button
            key={day.key}
            ref={registerItem(idx)}
            type="button"
            aria-pressed={isSelected}
            aria-label={`${day.weekday}, ngày ${day.dayNum}${day.hasDeadline ? ' (có deadline)' : ''}`}
            onClick={() => {
              if (highlighted) pulsePress();
              onSelectDay(day.key, isSelected);
            }}
            className={cn(
              'relative flex h-14 flex-col items-center justify-center rounded-2xl px-1 transition-[color,background-color,transform] duration-200 ease-calm active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
              highlighted
                ? 'bg-transparent text-[var(--hero-today-fg)] font-semibold'
                : 'bg-[var(--hero-chip-bg)] hover:bg-[var(--hero-chip-hover)] text-[var(--hero-fg)]'
            )}
          >
            <span className="relative z-[2] flex flex-col items-center justify-center gap-0.5">
              <span
                className={cn(
                  'text-[11px] leading-none transition-opacity duration-200',
                  highlighted ? 'opacity-75' : 'text-[var(--hero-muted)]'
                )}
              >
                {day.weekday}
              </span>
              <span className="text-sm font-semibold leading-tight tabular-nums">
                {day.dayNum}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'h-1 w-1 rounded-full transition-colors duration-200',
                  day.hasDeadline
                    ? highlighted
                      ? 'bg-[#4e34b8]'
                      : 'bg-white/90'
                    : 'bg-transparent'
                )}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}

type StatTabId = 'all' | 'active' | 'completed' | 'overdue';

function StatFilterGrid({
  stats,
  activeTab,
  mode,
  onSelect,
}: {
  stats: ReadonlyArray<{
    id: StatTabId;
    label: string;
    count: number;
    href: string;
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }>;
  activeTab: 'all' | 'active' | 'completed' | 'overdue' | 'messages';
  mode: 'dashboard' | 'events';
  onSelect: (id: StatTabId, href: string) => void;
}) {
  const [optimisticId, setOptimisticId] = useState<StatTabId | null>(null);

  useEffect(() => {
    setOptimisticId(null);
  }, [activeTab]);

  useEffect(() => {
    if (!optimisticId) return;
    const timer = window.setTimeout(() => setOptimisticId(null), 900);
    return () => window.clearTimeout(timer);
  }, [optimisticId]);

  const effectiveTab: StatTabId | null =
    optimisticId ?? (activeTab === 'messages' ? null : activeTab);
  const activeIdx = effectiveTab ? stats.findIndex((s) => s.id === effectiveTab) : -1;

  const { containerRef, pillRef, registerItem, pulsePress } = useSpringIndicator(
    activeIdx,
    stats.length,
    { stiffness: 360, damping: 25, maxStretch: 0.08 }
  );

  return (
    <div ref={containerRef} className="relative grid grid-cols-2 gap-2 flex-1 select-none">
      <span
        ref={pillRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-[1] rounded-xl border border-[var(--accent-border)] bg-accent-soft dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
        style={{ opacity: 0 }}
      />
      {stats.map((stat, idx) => {
        const selected = effectiveTab === stat.id;
        const isOverdueAlert = stat.id === 'overdue' && stat.count > 0;
        const Icon = stat.Icon;
        return (
          <button
            key={stat.id}
            ref={registerItem(idx)}
            type="button"
            aria-pressed={activeTab === stat.id}
            onClick={() => {
              if (mode === 'events') return;
              if (stat.id === activeTab) {
                pulsePress();
                setOptimisticId(null);
                return;
              }
              setOptimisticId(stat.id);
              onSelect(stat.id, stat.href);
            }}
            className={cn(
              'group relative flex min-h-14 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left select-none',
              'transition-[color,transform,border-color,background-color] duration-150 ease-calm',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              mode === 'dashboard' &&
                'cursor-pointer hover:border-[var(--border-strong)] active:scale-[0.98]',
              selected
                ? 'border-transparent bg-transparent hover:border-transparent'
                : 'border-transparent bg-raised text-ink-primary'
            )}
          >
            <span className="relative z-[2] flex min-w-0 items-center gap-2">
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors duration-150',
                  selected
                    ? 'text-accent'
                    : isOverdueAlert
                    ? 'text-[#dc2626] dark:text-[#f29598]'
                    : 'text-ink-muted/75 group-hover:text-ink-secondary'
                )}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span
                className={cn(
                  'truncate whitespace-nowrap text-xs font-medium leading-none transition-colors duration-150',
                  selected
                    ? 'text-ink-primary'
                    : 'text-ink-secondary group-hover:text-ink-primary'
                )}
              >
                {stat.label}
              </span>
            </span>
            <span
              className={cn(
                'relative z-[2] shrink-0 font-mono text-lg font-medium leading-none tabular-nums transition-colors duration-150',
                selected
                  ? 'text-accent'
                  : isOverdueAlert
                  ? 'text-[#dc2626] dark:text-[#f29598]'
                  : stat.count > 0
                  ? 'text-ink-primary'
                  : 'text-ink-muted'
              )}
            >
              {stat.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface ProjectsDashboardProps {
  mode?: 'dashboard' | 'events';
}

export function ProjectsDashboard({ mode = 'dashboard' }: ProjectsDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    visibleProjects: projects,
    tasks: allTasks,
    reports,
    currentUser,
    isAdmin,
    deleteProjects,
    purgeExpiredCompletedTasks,
  } = useAppStore();

  const tabParam = searchParams.get('tab');
  const activeTab: 'all' | 'active' | 'overdue' | 'completed' | 'messages' =
    mode === 'events'
      ? 'all'
      : tabParam === 'active'
      ? 'active'
      : tabParam === 'overdue'
      ? 'overdue'
      : tabParam === 'completed'
      ? 'completed'
      : tabParam === 'messages'
      ? 'messages'
      : 'all';

  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    mode: 'single',
    start: null,
    end: null,
    preset: null,
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [urlReady, setUrlReady] = useState(false);

  useEffect(() => {
    if (!isAdmin || activeTab === 'messages' || projects.length === 0) {
      setDeleteMode(false);
      setSelectedProjectIds([]);
      setDeleteModalOpen(false);
    }
  }, [isAdmin, activeTab, projects.length]);

  useEffect(() => {
    if (!deleteMode || deleteModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDeleteMode(false);
        setSelectedProjectIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteMode, deleteModalOpen]);

  useEffect(() => {
    setNowMs(Date.now());
    const tickId = window.setInterval(() => setNowMs(Date.now()), 60000);
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    const dateMode = params.get('dateMode') === 'range' ? 'range' : 'single';
    const start = params.get('start');
    const end = params.get('end');
    const presetParam = params.get('preset');
    const preset =
      presetParam === 'today' || presetParam === 'next7' || presetParam === 'overdue'
        ? presetParam
        : null;
    if (q) setQuery(q);
    if (start || end || preset || dateMode === 'range') {
      setDateFilter({ mode: dateMode, start: start || null, end: end || null, preset });
    }
    setUrlReady(true);
    return () => window.clearInterval(tickId);
  }, []);

  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams(window.location.search);
    const trimmed = query.trim();
    if (trimmed) params.set('q', trimmed);
    else params.delete('q');

    if (dateFilter.mode === 'range' && (dateFilter.start || dateFilter.end)) {
      params.set('dateMode', 'range');
    } else {
      params.delete('dateMode');
    }
    if (dateFilter.start) params.set('start', dateFilter.start);
    else params.delete('start');
    if (dateFilter.end && dateFilter.mode === 'range') params.set('end', dateFilter.end);
    else params.delete('end');
    if (dateFilter.preset) params.set('preset', dateFilter.preset);
    else params.delete('preset');

    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [urlReady, query, dateFilter]);

  const counts = useMemo(() => {
    const activeCount = projects.filter((p) => p.status === 'in_progress').length;
    const completedCount = projects.filter((p) => p.status === 'completed').length;
    const overdueCount =
      nowMs === null
        ? 0
        : projects.filter(
            (p) => p.status === 'in_progress' && new Date(p.deadline).getTime() < nowMs
          ).length;
    return { allCount: projects.length, activeCount, completedCount, overdueCount };
  }, [projects, nowMs]);

  const expiredCompletedTasks = useMemo(() => {
    if (nowMs === null) return [];
    const visibleProjectIds = new Set(projects.map((p) => p.id));
    return allTasks.filter(
      (t) => visibleProjectIds.has(t.projectId) && isTaskCompletedAndExpired(t, nowMs)
    );
  }, [projects, allTasks, nowMs]);

  const todayMeta = useMemo(() => {
    if (nowMs === null) return null;
    const d = new Date(nowMs);
    const fullDateLabel = new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(d);
    return { dayNum: d.getDate(), fullDateLabel };
  }, [nowMs]);

  const weekDays = useMemo(() => {
    if (nowMs === null) return [];
    const today = new Date(nowMs);
    const todayKey = toDateKey(today);
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayOffset);
    const deadlineKeys = new Set(projects.map((p) => toDateKey(new Date(p.deadline))));
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    return labels.map((weekday, idx) => {
      const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const key = toDateKey(dt);
      return {
        key,
        weekday,
        dayNum: dt.getDate(),
        isToday: key === todayKey,
        hasDeadline: deadlineKeys.has(key),
      };
    });
  }, [nowMs, projects]);

  const filteredProjects = useMemo(() => {
    const normalizedQuery = stripVietnameseTones(query.trim().toLowerCase());

    const base =
      mode === 'events' || activeTab === 'all'
        ? projects
        : activeTab === 'overdue'
        ? nowMs === null
          ? []
          : projects.filter(
              (p) => p.status === 'in_progress' && new Date(p.deadline).getTime() < nowMs
            )
        : projects.filter((p) =>
            activeTab === 'completed'
              ? p.status === 'completed'
              : p.status === 'in_progress'
          );

    const matched = base.filter((project) => {
      if (normalizedQuery) {
        const haystack = stripVietnameseTones(
          [project.name, project.code, project.description, ...project.keywords]
            .join(' ')
            .toLowerCase()
        );
        if (!haystack.includes(normalizedQuery)) return false;
      }

      if (dateFilter.preset === 'overdue') {
        return (
          nowMs !== null &&
          project.status === 'in_progress' &&
          new Date(project.deadline).getTime() < nowMs
        );
      }

      if (dateFilter.start) {
        const projectKey = toDateKey(new Date(project.deadline));
        if (dateFilter.mode === 'range' && dateFilter.end) {
          if (projectKey < dateFilter.start || projectKey > dateFilter.end) return false;
        } else {
          if (projectKey !== dateFilter.start) return false;
        }
      }

      return true;
    });

    return sortProjects(matched, allTasks);
  }, [projects, allTasks, activeTab, mode, query, dateFilter, nowMs]);

  const hasFilters = Boolean(query.trim() || dateFilter.start || dateFilter.preset);

  const clearAllFilters = () => {
    setQuery('');
    setDateFilter({ mode: dateFilter.mode, start: null, end: null, preset: null });
  };

  const selectedProjects = useMemo(() => {
    const idSet = new Set(selectedProjectIds);
    return projects.filter((p) => idSet.has(p.id));
  }, [projects, selectedProjectIds]);

  const deleteWarning = useMemo(
    () => summarizeActiveProjectsWarning(selectedProjects, allTasks),
    [selectedProjects, allTasks]
  );

  const selectedReportsCount = useMemo(() => {
    const idSet = new Set(selectedProjects.map((p) => p.id));
    return reports.filter((r) => idSet.has(r.projectId)).length;
  }, [reports, selectedProjects]);

  const activeSelectedProjectItems = useMemo(() => {
    const tasksByProject = new Map<string, { assigned: number; working: number }>();
    for (const task of allTasks) {
      if (task.status !== 'Đã giao' && task.status !== 'Đang làm') continue;
      const entry = tasksByProject.get(task.projectId) ?? { assigned: 0, working: 0 };
      if (task.status === 'Đã giao') entry.assigned += 1;
      else entry.working += 1;
      tasksByProject.set(task.projectId, entry);
    }

    return selectedProjects
      .filter((p) => {
        const countsForProj = tasksByProject.get(p.id);
        return (
          p.status === 'in_progress' ||
          Boolean(countsForProj && (countsForProj.assigned > 0 || countsForProj.working > 0))
        );
      })
      .map((p) => {
        const countsForProj = tasksByProject.get(p.id) ?? { assigned: 0, working: 0 };
        const parts: string[] = [];
        if (countsForProj.assigned > 0) parts.push(`${countsForProj.assigned} Đã giao`);
        if (countsForProj.working > 0) parts.push(`${countsForProj.working} Đang làm`);

        let statusLabel: string;
        if (p.status === 'in_progress') {
          statusLabel = parts.length > 0 ? `Đang làm · ${parts.join(', ')}` : 'Đang làm';
        } else {
          statusLabel = `Còn ${parts.join(', ')}`;
        }

        return {
          id: p.id,
          code: p.code,
          name: p.name,
          statusLabel,
        };
      });
  }, [selectedProjects, allTasks]);

  const handleRemoveFromDeleteSelection = (projectId: string) => {
    const next = selectedProjectIds.filter((id) => id !== projectId);
    setSelectedProjectIds(next);
    if (next.length === 0) {
      setDeleteModalOpen(false);
    }
  };

  const allFilteredSelected =
    filteredProjects.length > 0 &&
    filteredProjects.every((p) => selectedProjectIds.includes(p.id));

  const toggleProjectSelection = (projectId: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId]
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredProjects.map((p) => p.id);
    if (allFilteredSelected) {
      const drop = new Set(filteredIds);
      setSelectedProjectIds((prev) => prev.filter((id) => !drop.has(id)));
    } else {
      setSelectedProjectIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const exitDeleteMode = () => {
    setDeleteMode(false);
    setSelectedProjectIds([]);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {activeTab === 'messages' ? (
        <div>
          <h1 className="text-2xl font-medium text-ink-primary">
            Tin nhắn &amp; nhật ký Zalo Bot
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Thông báo dự án, cập nhật task và xác nhận tự động từ Zalo Bot
          </p>
        </div>
      ) : (
        /* Bento Hero: Left Planner Date & 7-Day Strip | Right Progress Ring & Stat Filters */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="planner-hero-card relative overflow-hidden lg:col-span-8 rounded-3xl p-5 flex flex-col justify-between gap-4">
            {/* Cosmic ambient layer strictly behind text & buttons */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
              <div
                className="hero-nebula-drift absolute -top-16 -right-10 h-52 w-52 rounded-full bg-[#c4a8ff]/34 blur-2xl"
              />
              <div
                className="hero-nebula-drift absolute -bottom-14 -left-10 h-44 w-44 rounded-full bg-[#7dd3fc]/26 blur-2xl"
                style={{ animationDelay: '-7s' }}
              />
              <div
                className="hero-nebula-drift absolute top-4 left-[44%] h-36 w-52 rounded-full bg-[#e0b8ff]/18 blur-3xl"
                style={{ animationDelay: '-11s' }}
              />
              <svg
                viewBox="0 0 800 260"
                preserveAspectRatio="xMidYMid slice"
                className="h-full w-full opacity-95"
              >
                <defs>
                  <linearGradient id="hero-streak-grad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.98)" />
                    <stop offset="35%" stopColor="rgba(196,232,255,0.75)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                  </linearGradient>
                  <radialGradient id="hero-moon-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(224,242,254,0.36)" />
                    <stop offset="100%" stopColor="rgba(224,242,254,0)" />
                  </radialGradient>
                </defs>

                {/* Orbital arcs across right & lower-left corners */}
                <ellipse
                  cx="690"
                  cy="44"
                  rx="192"
                  ry="84"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1"
                  transform="rotate(-14 690 44)"
                />
                <ellipse
                  cx="690"
                  cy="44"
                  rx="252"
                  ry="120"
                  fill="none"
                  stroke="rgba(216,232,255,0.18)"
                  strokeWidth="0.95"
                  strokeDasharray="3 6"
                  transform="rotate(-14 690 44)"
                />
                <ellipse
                  cx="70"
                  cy="218"
                  rx="165"
                  ry="76"
                  fill="none"
                  stroke="rgba(186,230,253,0.18)"
                  strokeWidth="0.9"
                  strokeDasharray="2 5"
                  transform="rotate(16 70 218)"
                />

                {/* Tiny satellite moon on the left */}
                <circle cx="106" cy="46" r="14" fill="url(#hero-moon-glow)" opacity="0.65" />
                <circle cx="106" cy="46" r="4.5" fill="rgba(240,236,255,0.45)" />

                {/* Delicate constellation lines */}
                <path
                  d="M366 34 L412 52 L456 28 L508 46"
                  fill="none"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="0.8"
                  strokeDasharray="2 3"
                />
                <circle cx="366" cy="34" r="1.8" fill="rgba(255,255,255,0.8)" className="hero-star-twinkle" />
                <circle cx="412" cy="52" r="1.5" fill="rgba(224,242,254,0.75)" className="hero-star-twinkle" style={{ animationDelay: '-1.5s' }} />
                <circle cx="456" cy="28" r="1.8" fill="rgba(255,255,255,0.82)" className="hero-star-twinkle" style={{ animationDelay: '-0.6s' }} />
                <circle cx="508" cy="46" r="1.6" fill="rgba(233,213,255,0.8)" className="hero-star-twinkle" style={{ animationDelay: '-2.3s' }} />

                {/* Richer twinkling starfield */}
                <circle cx="32" cy="36" r="1.5" fill="rgba(255,255,255,0.8)" className="hero-star-twinkle" />
                <circle cx="66" cy="22" r="1.3" fill="rgba(224,242,254,0.72)" className="hero-star-twinkle" style={{ animationDelay: '-0.9s' }} />
                <circle cx="148" cy="108" r="1.2" fill="rgba(255,255,255,0.62)" className="hero-star-twinkle" style={{ animationDelay: '-2.4s' }} />
                <circle cx="188" cy="26" r="1.4" fill="rgba(233,213,255,0.74)" className="hero-star-twinkle" style={{ animationDelay: '-1.7s' }} />
                <circle cx="242" cy="134" r="1.2" fill="rgba(255,255,255,0.58)" className="hero-star-twinkle" style={{ animationDelay: '-3.4s' }} />
                <circle cx="294" cy="44" r="1.3" fill="rgba(224,242,254,0.68)" className="hero-star-twinkle" style={{ animationDelay: '-2.1s' }} />
                <circle cx="332" cy="118" r="1.1" fill="rgba(255,255,255,0.55)" className="hero-star-twinkle" style={{ animationDelay: '-0.4s' }} />
                <circle cx="448" cy="112" r="1.3" fill="rgba(255,255,255,0.65)" className="hero-star-twinkle" style={{ animationDelay: '-2.8s' }} />
                <circle cx="486" cy="88" r="1.1" fill="rgba(224,242,254,0.62)" className="hero-star-twinkle" style={{ animationDelay: '-1.2s' }} />
                <circle cx="534" cy="134" r="1.4" fill="rgba(255,255,255,0.68)" className="hero-star-twinkle" style={{ animationDelay: '-3.8s' }} />
                <circle cx="554" cy="24" r="1.2" fill="rgba(255,255,255,0.78)" className="hero-star-twinkle" style={{ animationDelay: '-1.3s' }} />
                <circle cx="668" cy="142" r="1.5" fill="rgba(224,242,254,0.72)" className="hero-star-twinkle" style={{ animationDelay: '-1.6s' }} />
                <circle cx="718" cy="36" r="1.4" fill="rgba(255,255,255,0.85)" className="hero-star-twinkle" style={{ animationDelay: '-3.1s' }} />
                <circle cx="758" cy="96" r="1.9" fill="rgba(255,255,255,0.82)" className="hero-star-twinkle" style={{ animationDelay: '-0.8s' }} />
                <circle cx="782" cy="52" r="1.2" fill="rgba(233,213,255,0.76)" className="hero-star-twinkle" style={{ animationDelay: '-2.5s' }} />
                <circle cx="710" cy="168" r="1.2" fill="rgba(255,255,255,0.58)" className="hero-star-twinkle" style={{ animationDelay: '-1.9s' }} />
                <circle cx="42" cy="156" r="1.3" fill="rgba(224,242,254,0.65)" className="hero-star-twinkle" style={{ animationDelay: '-3.2s' }} />
                <circle cx="198" cy="168" r="1.1" fill="rgba(255,255,255,0.5)" className="hero-star-twinkle" style={{ animationDelay: '-0.7s' }} />
                <circle cx="388" cy="144" r="1.2" fill="rgba(233,213,255,0.6)" className="hero-star-twinkle" style={{ animationDelay: '-2.9s' }} />
                <circle cx="644" cy="24" r="1.3" fill="rgba(255,255,255,0.78)" className="hero-star-twinkle" style={{ animationDelay: '-1.1s' }} />
                <circle cx="776" cy="136" r="1.4" fill="rgba(224,242,254,0.72)" className="hero-star-twinkle" style={{ animationDelay: '-3.5s' }} />
                <circle cx="88" cy="126" r="1" fill="rgba(255,255,255,0.55)" className="hero-star-twinkle" style={{ animationDelay: '-1.8s' }} />

                {/* 8 luminous 4-point sparkles */}
                <path
                  d="M582 32L584 37.5L589.5 39.5L584 41.5L582 47L580 41.5L574.5 39.5L580 37.5Z"
                  fill="rgba(255,255,255,0.95)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '3.6s', animationDelay: '-1.1s' }}
                />
                <path
                  d="M736 116L737.7 120.7L742.4 122.4L737.7 124.1L736 128.8L734.3 124.1L729.6 122.4L734.3 120.7Z"
                  fill="rgba(224,242,254,0.92)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '4.4s', animationDelay: '-2.6s' }}
                />
                <path
                  d="M472 26L473.5 30L477.5 31.5L473.5 33L472 37L470.5 33L466.5 31.5L470.5 30Z"
                  fill="rgba(255,255,255,0.88)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '4.2s', animationDelay: '-0.4s' }}
                />
                <path
                  d="M668 96L669.2 99.2L672.4 100.4L669.2 101.6L668 104.8L666.8 101.6L663.6 100.4L666.8 99.2Z"
                  fill="rgba(233,213,255,0.9)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '3.9s', animationDelay: '-1.7s' }}
                />
                <path
                  d="M276 24L277.2 27.2L280.4 28.4L277.2 29.6L276 32.8L274.8 29.6L271.6 28.4L274.8 27.2Z"
                  fill="rgba(255,255,255,0.8)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '4.8s', animationDelay: '-2.2s' }}
                />
                <path
                  d="M126 124L127.1 127L130.1 128.1L127.1 129.2L126 132.2L124.9 129.2L121.9 128.1L124.9 127Z"
                  fill="rgba(224,242,254,0.78)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '5.1s', animationDelay: '-3.3s' }}
                />
                <path
                  d="M48 76L49.4 79.8L53.2 81.2L49.4 82.6L48 86.4L46.6 82.6L42.8 81.2L46.6 79.8Z"
                  fill="rgba(255,255,255,0.78)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '4.5s', animationDelay: '-0.8s' }}
                />
                <path
                  d="M524 102L525.3 105.5L528.8 106.8L525.3 108.1L524 111.6L522.7 108.1L519.2 106.8L522.7 105.5Z"
                  fill="rgba(224,242,254,0.85)"
                  className="hero-star-twinkle"
                  style={{ animationDuration: '3.7s', animationDelay: '-2.9s' }}
                />

                {/* Two staggered shooting star streaks */}
                <line
                  x1="696"
                  y1="18"
                  x2="758"
                  y2="18"
                  stroke="url(#hero-streak-grad)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  className="hero-shooting-star"
                />
                <line
                  x1="348"
                  y1="22"
                  x2="398"
                  y2="22"
                  stroke="url(#hero-streak-grad)"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  className="hero-shooting-star"
                  style={{ animationDuration: '12s', animationDelay: '-5.5s' }}
                />
              </svg>
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-black/10" />
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div
                  aria-hidden="true"
                  className="text-5xl sm:text-6xl font-semibold leading-none tracking-tight tabular-nums shrink-0"
                >
                  {todayMeta ? String(todayMeta.dayNum).padStart(2, '0') : '--'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium capitalize text-[var(--hero-muted)]">
                    {todayMeta?.fullDateLabel ?? 'Hôm nay'}
                  </p>
                  <h1 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight leading-snug break-words">
                    {mode === 'events'
                      ? 'Sự kiện & dự án ITSC'
                      : activeTab === 'overdue'
                      ? 'Dự án quá hạn'
                      : activeTab === 'completed'
                      ? 'Dự án đã hoàn thành'
                      : activeTab === 'active'
                      ? 'Dự án đang thực hiện'
                      : currentUser
                      ? `Xin chào, ${currentUser.name}`
                      : 'Dự án CLB ITSC'}
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--hero-muted)]">
                    {mode === 'events'
                      ? 'Chọn sự kiện để theo dõi task theo mã dự án'
                      : activeTab === 'overdue'
                      ? 'Các dự án đang thực hiện đã vượt quá hạn chót cần ưu tiên xử lý'
                      : mode === 'dashboard' && activeTab === 'all' && currentUser
                      ? 'Dự án CLB ITSC · Ưu tiên deadline gần nhất và tiến độ thấp hơn'
                      : 'Ưu tiên theo trạng thái, deadline gần nhất và tiến độ thấp hơn'}
                  </p>
                </div>
              </div>
            </div>

            {/* 7-day interactive strip (toggles single-day deadline filter) */}
            <div className="relative z-10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--hero-muted)]">
                <span>Lịch tuần này</span>
                {dateFilter.mode === 'single' && dateFilter.start && (
                  <button
                    type="button"
                    onClick={() =>
                      setDateFilter({ mode: 'single', start: null, end: null, preset: null })
                    }
                    className="rounded text-[var(--hero-fg)] underline underline-offset-4 hover:opacity-85 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Bỏ lọc ngày
                  </button>
                )}
              </div>

              <WeekDayStrip
                days={weekDays}
                dateFilter={dateFilter}
                onSelectDay={(dayKey, isSelected) => {
                  if (isSelected) {
                    setDateFilter({ mode: 'single', start: null, end: null, preset: null });
                  } else {
                    setDateFilter({ mode: 'single', start: dayKey, end: null, preset: null });
                  }
                }}
              />
            </div>
          </section>

          <section className="soft-card lg:col-span-4 rounded-3xl p-4 flex flex-col justify-between gap-3">
            {/* Compact Utility Header */}
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium text-ink-muted">Tổng quan</h2>
              {currentUser && (
                <div className="flex items-center gap-2">
                  <Link
                    href="/settings#zalo-link-section"
                    className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-lg border border-hairline bg-raised px-3 text-xs font-medium text-ink-secondary transition-[background-color,border-color,color,transform] duration-150 ease-calm hover:border-[var(--accent-border)] hover:bg-accent-soft hover:text-accent active:scale-[0.97] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    Liên kết Zalo
                  </Link>

                  {isAdmin && (
                    <button
                      type="button"
                      disabled={!deleteMode && projects.length === 0}
                      aria-label={deleteMode ? 'Thoát chế độ chọn xóa dự án' : 'Chọn dự án để xóa'}
                      aria-pressed={deleteMode}
                      title={deleteMode ? 'Hủy chọn xóa' : 'Chọn dự án để xóa'}
                      onClick={() => {
                        if (deleteMode) {
                          exitDeleteMode();
                        } else {
                          setDeleteMode(true);
                        }
                      }}
                      className={cn(
                        'inline-flex h-10 w-10 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border transition-[background-color,border-color,color,transform] duration-150 ease-calm active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] dark:focus-visible:ring-[#e5484d]',
                        !deleteMode && projects.length === 0
                          ? 'border-[#dc2626]/22 dark:border-[#e5484d]/25 bg-[#dc2626]/[0.06] dark:bg-[#e5484d]/[0.08] text-[#dc2626]/60 dark:text-[#f29598]/60 cursor-not-allowed'
                          : deleteMode
                          ? 'border-[#dc2626] dark:border-[#e5484d] bg-[#dc2626] dark:bg-[#e5484d] text-white cursor-pointer'
                          : 'border-[#dc2626]/35 dark:border-[#e5484d]/40 bg-[#dc2626]/10 dark:bg-[#e5484d]/14 text-[#dc2626] dark:text-[#f29598] hover:border-[#dc2626]/60 dark:hover:border-[#e5484d]/65 hover:bg-[#dc2626]/18 dark:hover:bg-[#e5484d]/22 cursor-pointer'
                      )}
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Clickable Filter Stat Tiles */}
            <StatFilterGrid
              stats={[
                { id: 'all', label: 'Tất cả', count: counts.allCount, href: '/', Icon: LayoutGrid },
                { id: 'active', label: 'Đang làm', count: counts.activeCount, href: '/?tab=active', Icon: Clock },
                { id: 'completed', label: 'Hoàn thành', count: counts.completedCount, href: '/?tab=completed', Icon: CheckCircle2 },
                { id: 'overdue', label: 'Quá hạn', count: counts.overdueCount, href: '/?tab=overdue', Icon: AlertTriangle },
              ]}
              activeTab={activeTab}
              mode={mode}
              onSelect={(_id, href) => {
                router.push(mode === 'events' ? '/events' : href);
              }}
            />

            {expiredCompletedTasks.length > 0 && (
              isAdmin ? (
                <button
                  type="button"
                  onClick={() => setPurgeOpen(true)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-hairline bg-raised/50 px-3 py-2 text-xs text-ink-secondary transition-colors hover:border-[var(--accent-border)] hover:text-ink-primary cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Trash2 className="h-3.5 w-3.5 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                    <span className="truncate">
                      Dọn {expiredCompletedTasks.length} việc xong quá hạn
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-accent shrink-0">Xóa</span>
                </button>
              ) : (
                <p className="text-center text-[11px] text-ink-muted">
                  Đã ẩn {expiredCompletedTasks.length} việc xong quá hạn khỏi tiến độ hôm nay
                </p>
              )
            )}
          </section>
        </div>
      )}

      {activeTab === 'messages' ? (
        <MessagesCenter />
      ) : (
        <>
          {/* Search & Calendar Toolbar */}
          <div className="soft-card relative z-30 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl p-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                id="project-search"
                name="project-search"
                type="search"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên dự án hoặc mã dự án…"
                aria-label="Tìm kiếm dự án"
                className={cn(
                  'input-field h-11 sm:h-10 w-full rounded-lg pl-9 text-sm',
                  query ? 'pr-11 sm:pr-9' : 'pr-3'
                )}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 sm:h-6 sm:w-6 items-center justify-center rounded-md text-ink-muted hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              )}
            </div>

            <CalendarFilter
              projects={projects}
              value={dateFilter}
              onChange={setDateFilter}
            />

            {isAdmin && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex h-11 sm:h-10 shrink-0 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white dark:text-[#0c0816] transition-[transform,opacity] duration-150 ease-calm hover:opacity-90 active:scale-[0.97] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Tạo dự án
              </button>
            )}
          </div>

          {isAdmin && deleteMode ? (
            <div className="rounded-2xl border border-[#dc2626]/30 dark:border-[#e5484d]/35 bg-[#dc2626]/[0.07] dark:bg-[#e5484d]/[0.1] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-ink-primary min-w-0">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#dc2626]/15 dark:bg-[#e5484d]/20 text-[#b91c1c] dark:text-[#f29598]">
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className="font-medium truncate">
                  {selectedProjects.length > 0
                    ? `Đã chọn ${selectedProjects.length} dự án`
                    : 'Chạm vào dự án muốn xóa'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                {filteredProjects.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    className="inline-flex h-9 sm:h-8 items-center gap-1.5 rounded-lg border border-hairline bg-card/80 px-3 text-xs font-medium text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    {allFilteredSelected ? 'Bỏ chọn' : 'Chọn tất cả'}
                  </button>
                )}
                <Button variant="secondary" size="sm" className="h-9 sm:h-8" onClick={exitDeleteMode}>
                  Hủy
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  className="h-9 sm:h-8"
                  disabled={selectedProjects.length === 0}
                  onClick={() => setDeleteModalOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Xóa ({selectedProjects.length})
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-2">
                <ArrowDownWideNarrow className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  Hiển thị <strong className="font-medium text-ink-primary tabular-nums">{filteredProjects.length}</strong> dự án
                </span>
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-ink-secondary hover:text-ink-primary underline underline-offset-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          )}

          {filteredProjects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map((project, idx) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  tasks={allTasks}
                  index={idx}
                  selectable={isAdmin && deleteMode}
                  selected={selectedProjectIds.includes(project.id)}
                  onToggleSelect={toggleProjectSelection}
                  href={
                    mode === 'events'
                      ? `/events/${encodeURIComponent(project.code)}`
                      : `/projects/${project.id}`
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title={
                !currentUser
                  ? 'Vui lòng đăng nhập để xem dự án'
                  : hasFilters
                  ? 'Không tìm thấy dự án phù hợp'
                  : isAdmin
                  ? 'Chưa có dự án nào'
                  : 'Chưa có dự án được phân công'
              }
              description={
                !currentUser
                  ? 'Đăng nhập hoặc tạo tài khoản để xem các dự án và task của bạn'
                  : hasFilters
                  ? 'Thử xóa từ khóa hoặc chọn khoảng ngày khác'
                  : isAdmin
                  ? 'Bấm nút Tạo dự án phía trên để bắt đầu giao task cho CLB'
                  : 'Bạn sẽ thấy các dự án tại đây ngay khi được Admin phân công task'
              }
              action={
                !currentUser ? (
                  <Button variant="primary" onClick={() => router.push('/login')}>
                    Đăng nhập
                  </Button>
                ) : hasFilters ? (
                  <Button variant="secondary" onClick={clearAllFilters}>
                    Xóa bộ lọc
                  </Button>
                ) : undefined
              }
            />
          )}
        </>
      )}

      {isAdmin && (
        <>
          <CreateProjectModal open={createOpen} onClose={() => setCreateOpen(false)} />
          <ConfirmDeleteModal
            open={deleteModalOpen && selectedProjects.length > 0}
            onClose={() => setDeleteModalOpen(false)}
            onConfirm={() => {
              deleteProjects(selectedProjects.map((p) => p.id));
              exitDeleteMode();
            }}
            entityLabel="dự án"
            itemCount={selectedProjects.length}
            itemName={
              selectedProjects.length === 1
                ? `${selectedProjects[0].code} — ${selectedProjects[0].name}`
                : `${selectedProjects.length} dự án (${selectedProjects.map((p) => p.code).join(', ')})`
            }
            impactSummary={`Sẽ xóa kèm ${deleteWarning.totalTasksCount} task và ${selectedReportsCount} báo cáo liên quan.`}
            activeWarningTitle={deleteWarning.hasActiveWarning ? deleteWarning.title : undefined}
            activeWarningBody={deleteWarning.hasActiveWarning ? deleteWarning.body : undefined}
            removableItems={activeSelectedProjectItems}
            removableListTitle="Dự án đã giao / đang làm"
            onRemoveItem={handleRemoveFromDeleteSelection}
          />
          <ConfirmDeleteModal
            open={purgeOpen}
            onClose={() => setPurgeOpen(false)}
            onConfirm={() => {
              purgeExpiredCompletedTasks();
            }}
            entityLabel="task"
            itemName={`${expiredCompletedTasks.length} nhiệm vụ đã hoàn thành quá hạn`}
            impactSummary="Chỉ xóa các nhiệm vụ đã ở trạng thái Hoàn thành và đã vượt qua hạn deadline (kèm báo cáo liên quan)."
          />
        </>
      )}
    </div>
  );
}
