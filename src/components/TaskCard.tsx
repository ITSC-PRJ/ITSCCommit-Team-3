"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, UserRound } from "lucide-react";
import type { Task } from "@/contracts/types";
import { cn } from "@/lib/utils";
import { formatDeadlineVN, isTaskOverdue } from "@/components/profilePrefs";
import { OwlCornerPeek } from "@/components/AuthOwlPeek";
import { TaskStatusBadge } from "@/components/ui/Badge";

interface TaskCardProps {
  task: Task;
  assigneeDisplayName?: string;
  nowMs?: number;
}

export function TaskCard({ task, assigneeDisplayName, nowMs = 0 }: TaskCardProps) {
  const overdue = nowMs > 0 && isTaskOverdue(task, nowMs);

  return (
    <div className="group relative h-full">
      <OwlCornerPeek />
      <Link
        href={`/tasks/${task.id}`}
        className={cn(
          "soft-card ease-calm relative z-10 flex h-full flex-col rounded-2xl p-5",
          "transition-[border-color,background-color,transform] duration-150",
          "hover:border-strong-token hover:-translate-y-0.5 active:scale-[0.98]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
          overdue && "border-[#dc2626]/45 dark:border-[#e5484d]/50"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="keycap-code inline-flex h-7 items-center rounded-md px-2 font-mono text-xs font-medium tabular-nums text-ink-primary">
            #{task.id}
          </span>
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

          <span
            className={cn(
              "inline-flex items-center gap-1.5 tabular-nums",
              overdue ? "font-medium text-[#b91c1c] dark:text-[#fca5a5]" : "text-ink-secondary"
            )}
          >
            <CalendarClock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>{formatDeadlineVN(task.deadline)}</span>
          </span>
        </div>
      </Link>
    </div>
  );
}
