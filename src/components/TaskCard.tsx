"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, UserRound } from "lucide-react";
import type { Task } from "@/contracts/types";
import { cn } from "@/lib/utils";
import {
  formatDeadlineVN,
  getDeadlineUrgency,
  getTaskProgressPercent,
  getTaskUiMeta,
} from "@/components/profilePrefs";
import { OwlCornerPeek } from "@/components/AuthOwlPeek";
import { TaskCodeChip, TaskStatusBadge } from "@/components/ui/Badge";

interface TaskCardProps {
  task: Task;
  assigneeDisplayName?: string;
  nowMs?: number;
}

export function TaskCard({ task, assigneeDisplayName, nowMs = 0 }: TaskCardProps) {
  const [taskCode, setTaskCode] = useState<string | undefined>(undefined);

  useEffect(() => {
    setTaskCode(getTaskUiMeta(task.id).code);
  }, [task.id]);

  const isCompleted = task.status === "Hoàn thành";
  const urgency =
    nowMs > 0
      ? getDeadlineUrgency(task.deadline, nowMs, isCompleted)
      : isCompleted
      ? "completed"
      : "calm";
  const overdue = urgency === "overdue";
  const percent = getTaskProgressPercent(task.status);

  const urgencyTextClass =
    overdue
      ? "font-medium text-[#b91c1c] dark:text-[#fca5a5]"
      : urgency === "critical"
      ? "font-medium text-accent-brand"
      : urgency === "warning"
      ? "text-ink-primary"
      : "text-ink-secondary";

  return (
    <div className="group relative h-full">
      <OwlCornerPeek />
      <Link
        href={`/tasks/${task.id}`}
        className={cn(
          "soft-card ease-calm relative z-10 flex h-full flex-col rounded-2xl p-5",
          "transition-[border-color,background-color,transform] duration-150",
          "hover:border-strong-token hover:bg-raised/40 hover:-translate-y-0.5 active:scale-[0.98]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
          overdue && "border-[#dc2626]/45 dark:border-[#e5484d]/50"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <TaskCodeChip id={task.id} code={taskCode} />
          <TaskStatusBadge status={task.status} overdue={overdue} />
        </div>

        <div className="mt-4 flex-1">
          <h2 className="flex items-start justify-between gap-2 text-base font-medium leading-snug text-ink-primary">
            <span>{task.title}</span>
            <ArrowUpRight
              className="mt-1 h-4 w-4 shrink-0 text-ink-muted transition-colors duration-150 group-hover:text-ink-primary"
              strokeWidth={1.5}
            />
          </h2>
        </div>

        <div className="border-hairline mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-secondary">
            <UserRound className="h-3.5 w-3.5 shrink-0 text-ink-muted" strokeWidth={1.5} />
            <span className="truncate font-medium text-ink-primary">
              {assigneeDisplayName ?? task.assignee}
            </span>
            <span className="text-ink-muted">@{task.assignee}</span>
          </span>

          <span className={cn("inline-flex items-center gap-1.5 tabular-nums", urgencyTextClass)}>
            <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>{formatDeadlineVN(task.deadline)}</span>
          </span>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-ink-muted">Tiến độ: {task.status}</span>
            <span className="font-mono font-medium tabular-nums text-ink-primary">
              {percent}%
            </span>
          </div>
          <div
            className="bg-raised border-hairline h-1.5 w-full overflow-hidden rounded-full border"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Tiến độ công việc ${task.title}: ${percent}%`}
          >
            <div
              className={cn(
                "ease-calm h-full w-full origin-left rounded-full transition-transform duration-300",
                overdue ? "bg-[#dc2626] dark:bg-[#e5484d]" : "bg-accent-brand",
                isCompleted && "opacity-65"
              )}
              style={{ transform: `scaleX(${percent / 100})` }}
            />
          </div>
        </div>
      </Link>
    </div>
  );
}
