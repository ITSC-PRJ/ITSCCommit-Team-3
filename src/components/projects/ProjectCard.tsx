'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, ArrowUpRight } from 'lucide-react';
import type { Project, Task } from '@/components/crowflow/types';
import {
  calculateProjectProgress,
  cn,
  formatDateTimeVN,
  getDeadlineUrgency,
} from '@/components/crowflow/utils';
import { ProjectCodeChip, ProjectStatusBadge } from '@/components/ui/Badge';
import { OwlCornerPeek } from '@/components/auth/AuthOwlPeek';

interface ProjectCardProps {
  project: Project;
  tasks: Task[];
  href?: string;
}

export function ProjectCard({ project, tasks, href }: ProjectCardProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const stats = calculateProjectProgress(project.id, tasks);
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

  return (
    <div className="group relative h-full">
      <OwlCornerPeek />
      <Link
        href={href ?? `/projects/${project.id}`}
        className={cn(
          'relative z-10 soft-card rounded-2xl p-4 sm:p-5 flex flex-col h-full',
          'transition-[border-color,background-color,transform] duration-150 ease-calm',
          'hover:border-[var(--border-strong)] hover:bg-raised/40 hover:-translate-y-0.5 active:scale-[0.98]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
        )}
      >
      {/* Top Row: Code & Status */}
      <div className="flex items-center justify-between gap-2">
        <ProjectCodeChip code={project.code} />
        <ProjectStatusBadge status={project.status} overdue={isOverdue} />
      </div>

      {/* Title only (description appears inside the project detail page) */}
      <div className="mt-4 flex-1">
        <h2 className="text-base font-medium leading-snug text-ink-primary flex items-start justify-between gap-2">
          <span className="min-w-0 break-words">{project.name}</span>
          <ArrowUpRight
            className="h-4 w-4 shrink-0 mt-1 text-ink-muted group-hover:text-ink-primary transition-colors duration-150"
            strokeWidth={1.5}
          />
        </h2>
      </div>

      {/* Meta: Deadline */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3">
        <span className="text-xs text-ink-muted">Deadline</span>
        <div className={cn('inline-flex items-center gap-1.5 text-xs tabular-nums', urgencyTextClass)}>
          <CalendarClock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>{formatDateTimeVN(project.deadline)}</span>
        </div>
      </div>

      {/* Progress Bar (GPU scaleX only) */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-ink-muted tabular-nums">
            {stats.completed}/{stats.total} task hoàn thành
          </span>
          <span className="font-mono font-medium text-ink-primary tabular-nums">
            {stats.percent}%
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-raised border border-hairline"
          role="progressbar"
          aria-valuenow={stats.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Tiến độ dự án ${project.name}: ${stats.percent}%`}
        >
          <div
            className={cn(
              'h-full w-full origin-left rounded-full bg-accent transition-transform duration-300 ease-calm',
              isCompleted && 'opacity-65'
            )}
            style={{ transform: `scaleX(${stats.percent / 100})` }}
          />
        </div>
      </div>
      </Link>
    </div>
  );
}
