'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Eraser,
  ExternalLink,
  Play,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { formatRelativeTimeVN } from '@/components/crowflow/utils';
import { Avatar, ProjectCodeChip, TaskStatusBadge, UpdatedBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { CountdownBar } from '@/components/projects/CountdownBar';
import { DiffHighlightedText } from './DiffHighlightedText';
import { TaskChecklist } from './TaskChecklist';
import { TaskFormModal } from './TaskFormModal';
import { ReportSection } from './ReportSection';
import type { TaskStatus } from '@/components/crowflow/types';

export function TaskDetailView({ taskId }: { taskId: string }) {
  const router = useRouter();
  const {
    tasks,
    projects,
    users,
    reports,
    canManageProject,
    canViewTask,
    canToggleChecklist,
    canClearHighlight,
    toggleChecklistItem,
    clearTaskHighlight,
    updateTaskStatus,
    deleteTask,
  } = useAppStore();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const task = tasks.find((t) => t.id === taskId);
  const project = task ? projects.find((p) => p.id === task.projectId) : undefined;

  const assignees = useMemo(() => {
    if (!task) return [];
    return users.filter((u) => task.assigneeIds.includes(u.id));
  }, [users, task]);

  if (!task || !project) {
    return (
      <EmptyState
        title="Không tìm thấy task"
        description="Task có thể đã được di chuyển hoặc không tồn tại"
        action={
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline bg-raised px-4 text-sm font-medium text-ink-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Về trang chủ
          </Link>
        }
      />
    );
  }

  const canManage = canManageProject(project.id);
  const canView = canViewTask(task, project);
  const canToggle = canToggleChecklist(task, project);
  const canClear = canClearHighlight(task, project);

  if (!canView) {
    return (
      <EmptyState
        title="Bạn chưa được phân công vào task này"
        description="Thành viên chỉ có thể xem các task mà mình được phân công"
        action={
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline bg-raised px-4 text-sm font-medium text-ink-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Về trang chủ
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/projects/${project.id}`}
          className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Quay lại dự án {project.name}
        </Link>
        <ProjectCodeChip code={project.code} />
      </div>

      <section className="soft-card rounded-3xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <TaskStatusBadge status={task.status} />
              {task.hasUnreadChanges && <UpdatedBadge />}
            </div>
            <h1 className="text-xl sm:text-2xl font-medium text-ink-primary break-words">
              {task.titleHighlighted ? (
                <mark className="diff-highlight">{task.title}</mark>
              ) : (
                task.title
              )}
            </h1>
            {task.hasUnreadChanges && task.lastUpdatedBy && (
              <p className="text-xs text-[#15803d] dark:text-[#6fd3a2]">
                Cập nhật gần nhất bởi {task.lastUpdatedBy}
                {task.lastUpdatedAt ? ` · ${formatRelativeTimeVN(task.lastUpdatedAt)}` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canToggle && task.status === 'Đã giao' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => updateTaskStatus(task.id, 'Đang làm')}
              >
                <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Bắt đầu làm
              </Button>
            )}
            {canToggle && task.status === 'Đang làm' && (
              task.submissionUrl?.trim() ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateTaskStatus(task.id, 'Chờ kiểm tra')}
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  Gửi kiểm tra
                </Button>
              ) : (
                <a
                  href="#report-section"
                  className="btn-primary inline-flex min-h-10 sm:min-h-0 sm:h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium whitespace-nowrap transition-colors"
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  Nộp link báo cáo
                </a>
              )
            )}
            {canManage && task.status === 'Chờ kiểm tra' && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateTaskStatus(task.id, 'Hoàn thành')}
                >
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  Duyệt hoàn thành
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateTaskStatus(task.id, 'Đang làm')}
                >
                  <RotateCcw className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                  Trả lại làm tiếp
                </Button>
              </>
            )}
            {canManage && (
              <select
                name="taskStatus"
                aria-label="Cập nhật trạng thái task"
                value={task.status}
                onChange={(e) => updateTaskStatus(task.id, e.target.value as TaskStatus)}
                className="input-field h-10 sm:h-8 rounded-full px-3.5 text-xs font-medium"
              >
                <option value="Đã giao" className="bg-card text-ink-primary">Đã giao</option>
                <option value="Đang làm" className="bg-card text-ink-primary">Đang làm</option>
                <option value="Chờ kiểm tra" className="bg-card text-ink-primary">Chờ kiểm tra</option>
                <option value="Hoàn thành" className="bg-card text-ink-primary">Hoàn thành</option>
              </select>
            )}
            {canClear && task.hasUnreadChanges && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => clearTaskHighlight(task.id)}
              >
                <Eraser className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                Xóa highlight
              </Button>
            )}
            {canManage && (
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Edit3 className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                Chỉnh sửa
              </Button>
            )}
            {canManage && (
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Xóa task
              </Button>
            )}
          </div>
        </div>

        <CountdownBar
          deadlineISO={task.deadline}
          createdAtISO={task.createdAt}
          isCompleted={task.status === 'Hoàn thành'}
          label="Deadline task"
          compact
        />

        {task.description && (
          <div className="space-y-2">
            <h2 className="text-xs font-medium text-ink-muted">Mô tả yêu cầu</h2>
            <div className="planner-dot-grid rounded-2xl border border-hairline bg-raised/40 px-4 py-3">
              <DiffHighlightedText
                text={task.description}
                segments={task.highlightedDescriptionSegments}
                hasUnreadChanges={task.hasUnreadChanges}
              />
            </div>
          </div>
        )}

        <TaskChecklist
          items={task.checklist}
          canToggle={canToggle}
          onToggle={(itemId) => toggleChecklistItem(task.id, itemId)}
        />

        {(task.progressNote || task.submissionUrl) && (
          <div className="grid grid-cols-1 gap-3 border-t border-hairline pt-4 sm:grid-cols-2">
            {task.progressNote && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-ink-muted">Ghi chú tiến độ gần nhất</p>
                <p className="text-sm leading-relaxed text-ink-primary break-words">
                  {task.progressNote}
                </p>
              </div>
            )}
            {task.submissionUrl && (
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-medium text-ink-muted">Link báo cáo đã nộp</p>
                {/^https?:\/\//i.test(task.submissionUrl.trim()) ? (
                  <a
                    href={task.submissionUrl.trim()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 max-w-full min-w-0 items-center gap-2 rounded-lg border border-hairline bg-raised px-3 py-1.5 text-xs font-medium text-accent hover:border-[var(--border-strong)] transition-colors"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                    <span className="min-w-0 truncate">{task.submissionUrl.trim()}</span>
                  </a>
                ) : (
                  <p className="text-xs text-ink-secondary break-all">{task.submissionUrl}</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="border-t border-hairline pt-4">
          <p className="mb-2 text-xs font-medium text-ink-muted">Thành viên tham gia</p>
          <div className="flex flex-wrap gap-2">
            {assignees.map((u) => (
              <div
                key={u.id}
                className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-raised px-3 py-2"
              >
                <Avatar name={u.name} color={u.avatarColor} avatarUrl={u.avatarUrl} size="xs" />
                <div className="leading-tight">
                  <p className="text-xs font-medium text-ink-primary">{u.name}</p>
                  <p className="text-xs text-ink-muted">{u.position}</p>
                </div>
              </div>
            ))}
            {assignees.length === 0 && (
              <p className="text-xs text-ink-muted">Chưa gán thành viên</p>
            )}
          </div>
        </div>
      </section>

      <ReportSection project={project} tasks={[task]} fixedTaskId={task.id} />

      {canManage && (
        <>
          <TaskFormModal
            open={editOpen}
            onClose={() => setEditOpen(false)}
            mode="edit"
            fixedProjectId={project.id}
            initialTask={task}
          />
          <ConfirmDeleteModal
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            onConfirm={() => {
              deleteTask(task.id);
              router.push(`/projects/${project.id}`);
            }}
            entityLabel="task"
            itemName={task.title}
            impactSummary={`Sẽ xóa kèm ${reports.filter((r) => r.taskId === task.id).length} báo cáo liên quan đến task này.`}
          />
        </>
      )}
    </div>
  );
}
