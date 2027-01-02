'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, ArrowUpRight, Check } from 'lucide-react';
import type { Project, Task } from '@/components/crowflow/types';
import {
  calculateProjectProgress,
  cn,
  formatDateTimeVN,
  getDeadlineUrgency,
} from '@/components/crowflow/utils';
import { ProjectCodeChip, ProjectStatusBadge } from '@/components/ui/Badge';

interface ProjectCardProps {
  project: Project;
  tasks: Task[];
  href?: string;
  index?: number;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (projectId: string) => void;
}

export function ProjectCard({
  project,
  tasks,
  href,
  index = 0,
  selectable = false,
  selected = false,
  onToggleSelect,
}: ProjectCardProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const stats = calculateProjectProgress(project.id, tasks, project.status);
  const isCompleted = project.status === 'completed';
  const urgency =
    nowMs !== null
      ? getDeadlineUrgency(project.deadline, nowMs, isCompleted)
      : isCompleted
      ? 'completed'
      : 'calm';
  const isOverdue = urgency === 'overdue';

  const urgencyTextClass =
    urgency === 'overdue' || urgency === 'critical'
      ? 'text-accent font-medium'
      : urgency === 'warning'
      ? 'text-ink-primary'
      : 'text-ink-secondary';

  const tintClass = `planner-card-tint-${index % 4}`;

  return (
    <div
      className="group relative h-full animate-stagger"
      style={{ '--stagger': Math.min(index, 5) } as React.CSSProperties}
    >
      <article
        className={cn(
          'relative z-10 soft-card rounded-[22px] p-5 flex flex-col h-full',
          tintClass,
          'transition-[border-color,background-color,transform,box-shadow] duration-150 ease-calm',
          selectable && selected
            ? 'border-[#dc2626]/55 dark:border-[#e5484d]/60 ring-2 ring-[#dc2626]/20 dark:ring-[#e5484d]/20'
            : selectable
            ? 'hover:border-[#dc2626]/40 dark:hover:border-[#e5484d]/45 hover:-translate-y-0.5 active:scale-[0.98]'
            : 'hover:border-[var(--accent-border)] hover:-translate-y-0.5 active:scale-[0.98]',
          'focus-within:ring-2 focus-within:ring-accent'
        )}
      >
        {/* Top Row: Code & Status */}
        <div className="flex items-center justify-between gap-2">
          <ProjectCodeChip
            code={project.code}
            className={cn('relative z-10', selectable && 'pointer-events-none')}
          />
          <ProjectStatusBadge status={project.status} overdue={isOverdue} />
        </div>

        {/* Title only (description appears inside the project detail page) */}
        <div className="mt-4 flex-1">
          <h2 className="text-base font-medium leading-snug text-pretty text-ink-primary flex items-start justify-between gap-2">
            {selectable ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={Boolean(selected)}
                onClick={() => onToggleSelect?.(project.id)}
                className="text-left min-w-0 break-words after:absolute after:inset-0 after:z-0 after:rounded-[22px] focus-visible:outline-none cursor-pointer"
              >
                {project.name}
              </button>
            ) : (
              <Link
                href={href ?? `/projects/${project.id}`}
                className="min-w-0 break-words after:absolute after:inset-0 after:z-0 after:rounded-[22px] focus-visible:outline-none"
              >
                {project.name}
              </Link>
            )}
            {selectable ? (
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-150',
                  selected
                    ? 'border-[#dc2626] bg-[#dc2626] dark:border-[#e5484d] dark:bg-[#e5484d] text-white'
                    : 'border-[var(--border-strong)] bg-raised text-transparent group-hover:border-[#dc2626]/55 dark:group-hover:border-[#e5484d]/55'
                )}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
            ) : (
              <ArrowUpRight
                className="h-4 w-4 shrink-0 mt-1 text-ink-muted transition-[transform,color] duration-150 ease-calm group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
          </h2>
        </div>

        {/* Meta: Deadline */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-4">
          <span className="text-xs text-ink-muted">Deadline</span>
          <div className={cn('inline-flex items-center gap-1.5 text-xs tabular-nums', urgencyTextClass)}>
            <CalendarClock className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>{formatDateTimeVN(project.deadline)}</span>
          </div>
        </div>

        {/* Progress Bar (GPU scaleX only) */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-ink-muted tabular-nums">
              {stats.total === 0 && isCompleted
                ? 'Dự án đã hoàn thành'
                : `${stats.completed}/${stats.total} task hoàn thành`}
            </span>
            <span className="font-mono font-medium text-ink-primary tabular-nums">
              {stats.percent}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-raised border border-hairline"
            role="progressbar"
            aria-valuenow={stats.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Tiến độ dự án ${project.name}: ${stats.percent}%`}
          >
            <div
              className={cn(
                'h-full w-full origin-left rounded-full progress-fill transition-transform duration-300 ease-calm',
                isCompleted && 'opacity-65'
              )}
              style={{ transform: `scaleX(${stats.percent / 100})` }}
            />
          </div>
          <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((step) => (
              <span
                key={step}
                className={cn(
                  'h-1.5 w-1.5 rounded-full transition-colors duration-200',
                  stats.percent >= step * 20
                    ? 'bg-accent'
                    : 'bg-raised border border-hairline'
                )}
              />
            ))}
          </div>
        </div>
      </article>
    </div>
  );
}
