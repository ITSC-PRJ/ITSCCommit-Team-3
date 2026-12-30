'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Eraser,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Project, Task } from '@/components/crowflow/types';
import { useAppStore } from '@/components/crowflow/store';
import { cn, formatDateTimeVN, formatRelativeTimeVN } from '@/components/crowflow/utils';
import { Avatar, TaskStatusBadge, UpdatedBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { DiffHighlightedText } from './DiffHighlightedText';
import { TaskChecklist } from './TaskChecklist';

interface TaskCardProps {
  task: Task;
  project: Project;
  onEdit: (task: Task) => void;
  index?: number;
}

export function TaskCard({ task, project, onEdit, index = 0 }: TaskCardProps) {
  const {
    users,
    reports,
    canManageProject,
    canToggleChecklist,
    canClearHighlight,
    toggleChecklistItem,
    updateTaskStatus,
    clearTaskHighlight,
    deleteTask,
  } = useAppStore();

  const [deleteOpen, setDeleteOpen] = useState(false);

  const canManage = canManageProject(project.id);
  const canToggle = canToggleChecklist(task, project);
  const canClear = canClearHighlight(task, project);
  const taskReportCount = useMemo(
    () => reports.filter((r) => r.taskId === task.id).length,
    [reports, task.id]
  );

  const assignees = useMemo(
    () => users.filter((u) => task.assigneeIds.includes(u.id)),
    [users, task.assigneeIds]
  );

  return (
    <article
      style={{ '--stagger': Math.min(index, 5) } as React.CSSProperties}
      className={cn(
        'soft-card animate-stagger rounded-[22px] p-4 sm:p-5 space-y-4 transition-colors duration-200 hover:border-[var(--border-strong)]',
        task.hasUnreadChanges && 'border-[#16a34a]/40 dark:border-[#4cc38a]/40'
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <TaskStatusBadge status={task.status} />
            {task.hasUnreadChanges && <UpdatedBadge />}
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
              <CalendarClock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              {formatDateTimeVN(task.deadline)}
            </span>
          </div>
          <h3 className="text-base font-medium leading-snug text-ink-primary break-words">
            {task.titleHighlighted ? (
              <mark className="diff-highlight">{task.title}</mark>
            ) : (
              task.title
            )}
          </h3>
          {task.hasUnreadChanges && task.lastUpdatedBy && (
            <p className="text-xs text-[#15803d] dark:text-[#6fd3a2]">
              Cập nhật bởi {task.lastUpdatedBy}
              {task.lastUpdatedAt ? ` · ${formatRelativeTimeVN(task.lastUpdatedAt)}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canToggle && task.status === 'Đã giao' && (
            <Button
              variant="primary"
              size="sm"
              className="h-9 sm:h-8"
              onClick={() => updateTaskStatus(task.id, 'Đang làm')}
            >
              <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Bắt đầu làm
            </Button>
          )}
          {canManage && task.status === 'Chờ kiểm tra' && (
            <>
              <Button
                variant="primary"
                size="sm"
                className="h-9 sm:h-8"
                onClick={() => updateTaskStatus(task.id, 'Hoàn thành')}
              >
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Duyệt hoàn thành
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="h-9 sm:h-8"
                onClick={() => updateTaskStatus(task.id, 'Đang làm')}
              >
                <RotateCcw className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                Trả lại
              </Button>
            </>
          )}
          {canClear && task.hasUnreadChanges && (
            <Button
              variant="secondary"
              size="sm"
              className="h-9 sm:h-8"
              onClick={() => clearTaskHighlight(task.id)}
              title="Tắt nền xanh lá sau khi đã nắm thông tin"
            >
              <Eraser className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
              Xóa highlight
            </Button>
          )}
          {canManage && (
            <Button variant="secondary" size="sm" className="h-9 sm:h-8" onClick={() => onEdit(task)}>
              <Edit3 className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
              Chỉnh sửa
            </Button>
          )}
          {canManage && (
            <Button
              variant="danger"
              size="sm"
              className="h-9 sm:h-8"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Xóa
            </Button>
          )}
          <Link
            href={`/tasks/${task.id}`}
            className="group/detail inline-flex h-10 sm:h-8 items-center gap-1 rounded-full border border-hairline bg-raised px-3.5 text-xs font-medium text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors"
          >
            Chi tiết
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-150 ease-calm group-hover/detail:translate-x-0.5 group-hover/detail:-translate-y-0.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>

      {task.description && (
        <DiffHighlightedText
          text={task.description}
          segments={task.highlightedDescriptionSegments}
          hasUnreadChanges={task.hasUnreadChanges}
        />
      )}

      <TaskChecklist
        items={task.checklist}
        canToggle={canToggle}
        onToggle={(itemId) => toggleChecklistItem(task.id, itemId)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {assignees.slice(0, 4).map((u) => (
              <Avatar
                key={u.id}
                name={u.name}
                color={u.avatarColor}
                avatarUrl={u.avatarUrl}
                size="sm"
                className="ring-2 ring-card"
              />
            ))}
          </div>
          <span className="text-xs text-ink-secondary">
            {assignees.length === 0
              ? 'Chưa gán thành viên'
              : assignees.length <= 2
              ? assignees.map((u) => u.name).join(', ')
              : `${assignees[0].name} và ${assignees.length - 1} thành viên khác`}
          </span>
        </div>
        {!canToggle && (
          <span className="text-xs text-ink-muted">
            Chế độ chỉ xem
          </span>
        )}
      </div>

      {canManage && (
        <ConfirmDeleteModal
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => deleteTask(task.id)}
          entityLabel="task"
          itemName={task.title}
          impactSummary={
            taskReportCount > 0
              ? `Sẽ xóa kèm ${taskReportCount} báo cáo liên quan đến task này.`
              : 'Task này hiện chưa có báo cáo đính kèm.'
          }
        />
      )}
    </article>
  );
}
