'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Link2, Send, ExternalLink, FileText } from 'lucide-react';
import type { Project, ReportStatus, Task } from '@/components/crowflow/types';
import { useAppStore } from '@/components/crowflow/store';
import { cn, formatFileSize, formatRelativeTimeVN } from '@/components/crowflow/utils';
import { Avatar, ReportStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';

interface ReportSectionProps {
  project: Project;
  tasks: Task[];
  fixedTaskId?: string;
}

export function ReportSection({ project, tasks, fixedTaskId }: ReportSectionProps) {
  const { users, reports, canManageProject, submitReport, updateReportStatus } = useAppStore();

  const canManage = canManageProject(project.id);

  const [selectedTaskId, setSelectedTaskId] = useState(fixedTaskId ?? tasks[0]?.id ?? '');
  const [link, setLink] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [filterTaskId, setFilterTaskId] = useState<string>(fixedTaskId ?? 'all');
  const [urlReady, setUrlReady] = useState(false);

  useEffect(() => {
    if (fixedTaskId) {
      setSelectedTaskId(fixedTaskId);
      return;
    }
    setSelectedTaskId((prev) =>
      prev && tasks.some((t) => t.id === prev) ? prev : tasks[0]?.id ?? ''
    );
  }, [fixedTaskId, tasks]);

  useEffect(() => {
    if (fixedTaskId) return;
    const param = new URLSearchParams(window.location.search).get('reportTask');
    if (param) setFilterTaskId(param);
    setUrlReady(true);
  }, [fixedTaskId]);

  useEffect(() => {
    if (fixedTaskId || !urlReady) return;
    const params = new URLSearchParams(window.location.search);
    if (filterTaskId === 'all') params.delete('reportTask');
    else params.set('reportTask', filterTaskId);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [fixedTaskId, urlReady, filterTaskId]);

  const userMap = useMemo(() => {
    const map = new Map<string, (typeof users)[number]>();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  const taskMap = useMemo(() => {
    const map = new Map<string, Task>();
    tasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tasks]);

  const projectReports = useMemo(() => {
    const allowedTaskIds = new Set(tasks.map((t) => t.id));
    return reports
      .filter((r) => r.projectId === project.id && allowedTaskIds.has(r.taskId))
      .filter((r) => (fixedTaskId ? r.taskId === fixedTaskId : filterTaskId === 'all' || r.taskId === filterTaskId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [reports, project.id, tasks, filterTaskId, fixedTaskId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const targetTask = fixedTaskId ?? selectedTaskId;
    if (!targetTask) {
      setError('Vui lòng chọn task liên quan trước khi gửi báo cáo');
      return;
    }
    if (link.trim() && !/^https?:\/\//i.test(link.trim())) {
      setError('Link đính kèm cần bắt đầu bằng http:// hoặc https://');
      return;
    }
    if (!message.trim() && !link.trim()) {
      setError('Vui lòng nhập ghi chú hoặc link báo cáo');
      return;
    }
    const res = submitReport({
      projectId: project.id,
      taskId: targetTask,
      link: link.trim() || undefined,
      message: message.trim() || 'Đã đính kèm báo cáo công việc',
    });
    if (!res.ok) {
      setError(res.error ?? 'Không thể gửi báo cáo');
      return;
    }
    setLink('');
    setMessage('');
  };

  const statusOptions: Array<{ id: ReportStatus; label: string }> = [
    { id: 'pending', label: 'Chờ duyệt' },
    { id: 'approved', label: 'Đã duyệt' },
    { id: 'needs_revision', label: 'Cần bổ sung' },
  ];

  return (
    <section id="report-section" className="scroll-mt-20 space-y-4">
      <div>
        <h2 className="text-lg font-medium text-ink-primary">
          Nộp báo cáo & trao đổi tiến độ
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="soft-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className={cn('grid grid-cols-1 gap-4', !fixedTaskId && 'sm:grid-cols-2')}>
          {!fixedTaskId && (
            <div>
              <label htmlFor="report-task" className="mb-2 block text-xs font-medium text-ink-secondary">
                Task liên quan <span className="text-[#e5484d]">*</span>
              </label>
              <select
                id="report-task"
                name="taskId"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
              >
                {tasks.length === 0 ? (
                  <option value="">Dự án chưa có task nào</option>
                ) : (
                  tasks.map((t) => (
                    <option key={t.id} value={t.id} className="bg-card text-ink-primary">
                      {t.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="report-link" className="mb-2 block text-xs font-medium text-ink-secondary">
              Link đính kèm
            </label>
            <div className="relative">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                id="report-link"
                name="link"
                type="url"
                autoComplete="off"
                spellCheck={false}
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://www.figma.com/file/…"
                className="input-field h-11 sm:h-10 w-full rounded-lg pl-9 pr-3 text-sm"
              />
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              Nộp link hợp lệ (http:// hoặc https://) sẽ tự chuyển task sang &ldquo;Chờ kiểm tra&rdquo;
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="report-message" className="mb-2 block text-xs font-medium text-ink-secondary">
            Ghi chú báo cáo
          </label>
          <textarea
            id="report-message"
            name="message"
            autoComplete="off"
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tóm tắt phần đã xong hoặc vướng mắc cần hỗ trợ"
            className="input-field w-full rounded-lg px-3 py-2 text-sm resize-y"
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="md" disabled={tasks.length === 0} className="w-full sm:w-auto">
            <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Gửi báo cáo
          </Button>
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
            {error}
          </p>
        )}
      </form>

      {!fixedTaskId && tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterTaskId('all')}
            className={cn(
              'h-10 sm:h-8 rounded-lg border px-3 text-xs font-medium transition-colors',
              filterTaskId === 'all'
                ? 'active-step'
                : 'border-hairline bg-card text-ink-secondary hover:text-ink-primary'
            )}
          >
            Tất cả task ({reports.filter((r) => r.projectId === project.id && tasks.some((t) => t.id === r.taskId)).length})
          </button>
          {tasks.map((t) => {
            const count = reports.filter((r) => r.taskId === t.id).length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTaskId(t.id)}
                className={cn(
                  'h-10 sm:h-8 max-w-full sm:max-w-[240px] truncate rounded-lg border px-3 text-xs font-medium transition-colors',
                  filterTaskId === t.id
                    ? 'active-step'
                    : 'border-hairline bg-card text-ink-secondary hover:text-ink-primary'
                )}
              >
                {t.title} ({count})
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-3">
        {projectReports.map((report) => {
          const author = userMap.get(report.authorId);
          const task = taskMap.get(report.taskId);
          return (
            <div
              key={report.id}
              className="soft-card rounded-2xl p-4 sm:p-5 space-y-3 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  {author && (
                    <Avatar
                      name={author.name}
                      color={author.avatarColor}
                      avatarUrl={author.avatarUrl}
                      size="sm"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink-primary">
                        {author?.name ?? 'Thành viên ITSC'}
                      </span>
                      <span className="text-xs text-ink-muted">
                        · {author?.position ?? 'Thành viên'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {formatRelativeTimeVN(report.createdAt)}
                      {task && !fixedTaskId && (
                        <>
                          {' · '}
                          <span className="text-ink-secondary">{task.title}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {canManage ? (
                  <select
                    name="reportStatus"
                    aria-label="Đổi trạng thái báo cáo"
                    value={report.status}
                    onChange={(e) =>
                      updateReportStatus(report.id, e.target.value as ReportStatus)
                    }
                    className="input-field h-9 sm:h-8 rounded-lg pl-2.5 text-xs font-medium cursor-pointer shrink-0"
                  >
                    {statusOptions.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-card text-ink-primary">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <ReportStatusBadge status={report.status} />
                )}
              </div>

              <p className="text-sm leading-relaxed text-ink-secondary">{report.message}</p>

              {(report.link || report.fileName) && (
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  {report.link && (
                    <a
                      href={report.link}
                      target="_blank"
                      rel="noreferrer"
                      className="group/ext inline-flex min-h-9 sm:min-h-8 max-w-full min-w-0 items-center gap-2 rounded-lg border border-hairline bg-raised px-3 py-1.5 text-xs font-medium text-accent hover:border-[var(--border-strong)] transition-colors"
                    >
                      <ExternalLink
                        className="h-4 w-4 shrink-0 transition-transform duration-150 ease-calm group-hover/ext:translate-x-0.5 group-hover/ext:-translate-y-0.5"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 truncate">{report.link}</span>
                    </a>
                  )}
                  {report.fileName && (
                    <span className="inline-flex min-h-9 sm:min-h-8 max-w-full min-w-0 items-center gap-2 rounded-lg border border-hairline bg-raised px-3 py-1.5 text-xs text-ink-primary">
                      <FileText className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.5} aria-hidden="true" />
                      <span className="min-w-0 truncate">{report.fileName}</span>
                      {report.fileSize && (
                        <span className="shrink-0 whitespace-nowrap font-mono text-xs text-ink-muted tabular-nums">
                          {formatFileSize(report.fileSize)}
                        </span>
                      )}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {projectReports.length === 0 && (
          <div className="soft-card rounded-2xl px-6 py-8 text-center text-sm text-ink-muted">
            Chưa có báo cáo nào được gửi cho mục này
          </div>
        )}
      </div>
    </section>
  );
}
