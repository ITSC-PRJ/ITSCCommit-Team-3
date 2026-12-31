'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import {
  calculateProjectProgress,
  cn,
  summarizeActiveProjectsWarning,
} from '@/components/crowflow/utils';
import { Avatar, ProjectCodeChip, ProjectStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { useSpringIndicator } from '@/components/ui/useSpringIndicator';
import { CountdownBar } from './CountdownBar';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { ReportSection } from '@/components/tasks/ReportSection';
import type { Task, TaskStatus } from '@/components/crowflow/types';

const STATUS_FILTER_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'Đã giao', label: 'Đã giao' },
  { id: 'Đang làm', label: 'Đang làm' },
  { id: 'Chờ kiểm tra', label: 'Chờ kiểm tra' },
  { id: 'Hoàn thành', label: 'Hoàn thành' },
] as const;

function StatusFilterBar({
  value,
  onChange,
}: {
  value: 'all' | TaskStatus;
  onChange: (next: 'all' | TaskStatus) => void;
}) {
  const activeIdx = STATUS_FILTER_OPTIONS.findIndex((opt) => opt.id === value);
  const { containerRef, pillRef, registerItem, pulsePress } = useSpringIndicator(
    activeIdx,
    STATUS_FILTER_OPTIONS.length,
    { stiffness: 380, damping: 26, maxStretch: 0.12 }
  );

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label="Lọc task theo trạng thái"
      className="planner-segmented relative inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full p-1 select-none"
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 rounded-full bg-accent shadow-[0_2px_10px_rgba(92,70,210,0.32)]"
        style={{ opacity: 0 }}
      />
      {STATUS_FILTER_OPTIONS.map((opt, idx) => {
        const selected = value === opt.id;
        return (
          <button
            key={opt.id}
            ref={registerItem(idx)}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => {
              if (selected) pulsePress();
              onChange(opt.id);
            }}
            className={cn(
              'relative z-10 h-10 sm:h-8 rounded-full border border-transparent px-3.5 text-xs font-medium whitespace-nowrap transition-[color,transform] duration-200 ease-calm active:scale-[0.95] cursor-pointer',
              selected
                ? 'text-white dark:text-[#0c0816]'
                : 'text-ink-secondary hover:text-ink-primary'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface ProjectDetailViewProps {
  idOrCode: string;
  backHref?: string;
  backLabel?: string;
}

export function ProjectDetailView({
  idOrCode,
  backHref = '/',
  backLabel = 'Quay lại trang chủ',
}: ProjectDetailViewProps) {
  const router = useRouter();
  const {
    projects,
    tasks,
    reports,
    users,
    isAdmin,
    canManageProject,
    canViewProject,
    canViewTask,
    updateProjectStatus,
    deleteProject,
  } = useAppStore();

  const decoded = decodeURIComponent(idOrCode).toLowerCase();
  const project = useMemo(
    () =>
      projects.find(
        (p) => p.id.toLowerCase() === decoded || p.code.toLowerCase() === decoded
      ),
    [projects, decoded]
  );

  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [urlReady, setUrlReady] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    setNowMs(Date.now());
    const statusParam = new URLSearchParams(window.location.search).get('status');
    if (
      statusParam === 'Đã giao' ||
      statusParam === 'Đang làm' ||
      statusParam === 'Chờ kiểm tra' ||
      statusParam === 'Hoàn thành'
    ) {
      setStatusFilter(statusParam);
    }
    setUrlReady(true);
  }, []);

  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams(window.location.search);
    if (statusFilter === 'all') params.delete('status');
    else params.set('status', statusFilter);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [urlReady, statusFilter]);

  if (!project) {
    return (
      <EmptyState
        title="Không tìm thấy dự án"
        description={`Không có dự án khớp với mã "${idOrCode}"`}
        action={
          <Link
            href={backHref}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline bg-raised px-4 text-sm font-medium text-ink-primary hover:border-[var(--border-strong)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            {backLabel}
          </Link>
        }
      />
    );
  }

  const canManage = canManageProject(project.id);
  const projectMembers = (project.memberIds ?? [])
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));
  const canView = canViewProject(project.id);

  if (!canView) {
    return (
      <EmptyState
        title="Bạn chưa được phân công vào dự án này"
        description="Thành viên chỉ có thể xem các dự án và task mà mình được phân công"
        action={
          <Link
            href={backHref}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-hairline bg-raised px-4 text-sm font-medium text-ink-primary hover:border-[var(--border-strong)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            {backLabel}
          </Link>
        }
      />
    );
  }

  const allProjectTasks = tasks.filter((t) => t.projectId === project.id);
  const projectTasks = allProjectTasks
    .filter((t) => canViewTask(t, project))
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
  const visibleTasks =
    statusFilter === 'all'
      ? projectTasks
      : projectTasks.filter((t) => t.status === statusFilter);
  const progress = calculateProjectProgress(project.id, tasks, project.status);
  const projectDeleteWarning = summarizeActiveProjectsWarning([project], allProjectTasks);
  const isCompleted = project.status === 'completed';
  const isOverdue =
    !isCompleted && nowMs !== null && new Date(project.deadline).getTime() < nowMs;

  return (
    <div className="space-y-8 animate-fade-up">
      <Link
        href={backHref}
        className="inline-flex min-h-9 sm:min-h-0 items-center gap-2 text-sm text-ink-secondary hover:text-ink-primary transition-colors"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        {backLabel}
      </Link>

      {/* Project Header & Real-time Countdown */}
      <section className="soft-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            {/* Compact progress ring matching Dashboard */}
            <div className="relative hidden sm:flex h-16 w-16 shrink-0 items-center justify-center">
              <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="hsl(var(--accent))"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 26}
                  strokeDashoffset={2 * Math.PI * 26 * (1 - progress.percent / 100)}
                  className="transition-[stroke-dashoffset] duration-500 ease-calm"
                />
              </svg>
              <span className="absolute font-mono text-xs font-semibold text-ink-primary tabular-nums">
                {progress.percent}%
              </span>
            </div>

            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <ProjectCodeChip code={project.code} showHint />
                <ProjectStatusBadge status={project.status} overdue={isOverdue} />
              </div>
              <h1 className="text-xl sm:text-2xl font-medium text-ink-primary break-words">
                {project.name}
              </h1>
              {project.description && (
                <p className="planner-dot-grid max-w-3xl rounded-2xl border border-hairline bg-raised/40 px-4 py-3 text-sm leading-relaxed text-ink-secondary">
                  {project.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canManage && (
              <Button
                variant="secondary"
                size="md"
                onClick={() =>
                  updateProjectStatus(
                    project.id,
                    isCompleted ? 'in_progress' : 'completed'
                  )
                }
              >
                {isCompleted ? (
                  <>
                    <RotateCcw className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                    Mở lại dự án
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                    Đánh dấu hoàn thành
                  </>
                )}
              </Button>
            )}
            {canManage && (
              <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Tạo Task
              </Button>
            )}
            {isAdmin && (
              <Button variant="danger" size="md" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Xóa dự án
              </Button>
            )}
          </div>
        </div>

        {projectMembers.length > 0 && (
          <div className="flex items-center gap-2 border-t border-hairline pt-4">
            <span className="text-xs text-ink-muted">Thành viên tham gia ({projectMembers.length})</span>
            <div className="flex -space-x-2">
              {projectMembers.slice(0, 5).map((u) => (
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
            {projectMembers.length > 5 && (
              <span className="font-mono text-xs text-ink-muted tabular-nums">
                +{projectMembers.length - 5}
              </span>
            )}
          </div>
        )}

        {/* Overall Progress */}
        <div className="border-t border-hairline pt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-ink-muted tabular-nums">
              {progress.completed}/{progress.total} task hoàn thành
            </span>
            <span className="font-mono font-medium text-ink-primary tabular-nums">
              {progress.percent}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-raised border border-hairline">
            <div
              className={cn(
                'h-full w-full origin-left rounded-full progress-fill transition-transform duration-300 ease-calm',
                isCompleted && 'opacity-65'
              )}
              style={{ transform: `scaleX(${progress.percent / 100})` }}
            />
          </div>
        </div>

        <CountdownBar
          deadlineISO={project.deadline}
          createdAtISO={project.createdAt}
          isCompleted={isCompleted}
        />
      </section>

      {/* Task Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-medium text-ink-primary">
              Danh sách task ({projectTasks.length})
            </h2>
            {!canManage && (
              <p className="text-xs text-ink-secondary">
                Hiển thị các task bạn được phân công — bạn có thể xem & xóa highlight, tick [ ] và gửi báo cáo
              </p>
            )}
          </div>

          <StatusFilterBar value={statusFilter} onChange={setStatusFilter} />
        </div>

        {visibleTasks.length > 0 ? (
          <div className="space-y-4">
            {visibleTasks.map((task, idx) => (
              <TaskCard
                key={task.id}
                task={task}
                project={project}
                index={idx}
                onEdit={(t) => setEditingTask(t)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Chưa có task nào khớp bộ lọc"
            description={
              statusFilter === 'all'
                ? 'Phân công đầu việc đầu tiên cho dự án này'
                : 'Chuyển sang trạng thái khác để xem toàn bộ task'
            }
            action={
              statusFilter === 'all' && canManage ? (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  Tạo task đầu tiên
                </Button>
              ) : undefined
            }
          />
        )}
      </section>

      <ReportSection project={project} tasks={projectTasks} />

      {canManage && (
        <>
          <TaskFormModal
            open={createOpen}
            onClose={() => setCreateOpen(false)}
            mode="create"
            fixedProjectId={project.id}
          />
          <TaskFormModal
            open={Boolean(editingTask)}
            onClose={() => setEditingTask(null)}
            mode="edit"
            fixedProjectId={project.id}
            initialTask={editingTask ?? undefined}
          />
        </>
      )}

      {isAdmin && (
        <ConfirmDeleteModal
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => {
            deleteProject(project.id);
            router.push(backHref);
          }}
          entityLabel="dự án"
          itemName={`${project.code} — ${project.name}`}
          impactSummary={`Sẽ xóa kèm ${allProjectTasks.length} task và ${reports.filter((r) => r.projectId === project.id).length} báo cáo thuộc dự án này.`}
          activeWarningTitle={
            projectDeleteWarning.hasActiveWarning ? projectDeleteWarning.title : undefined
          }
          activeWarningBody={
            projectDeleteWarning.hasActiveWarning ? projectDeleteWarning.body : undefined
          }
        />
      )}
    </div>
  );
}
