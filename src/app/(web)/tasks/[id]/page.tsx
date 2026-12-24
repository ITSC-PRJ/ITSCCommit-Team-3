"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Link2,
  Play,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import type { Task, User } from "@/contracts/types";
import { deleteTask, getMe, getTask, getUsers, logout, updateTask } from "@/components/api";
import {
  formatDeadlineVN,
  getTaskUiMeta,
  getUserUiPref,
  isSafeHttpUrl,
  isTaskOverdue,
  type TaskUiMeta,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { CountdownBar } from "@/components/CountdownBar";
import { TaskFormModal } from "@/components/TaskFormModal";
import { Avatar, TaskCodeChip, TaskStatusBadge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";
import { ConfirmDeleteModal } from "@/components/ui/ConfirmDeleteModal";
import { EmptyState } from "@/components/ui/EmptyState";

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToast, avatarTick } = useTheme();

  const rawId = params?.id ?? "";
  const numericId = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

  const [me, setMe] = useState<User | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [nowMs, setNowMs] = useState(0);
  const [assigneeColor, setAssigneeColor] = useState("#5B5BD6");
  const [assigneeAvatarUrl, setAssigneeAvatarUrl] = useState("");
  const [taskMeta, setTaskMeta] = useState<TaskUiMeta>({});

  const [progressNote, setProgressNote] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [savingReport, setSavingReport] = useState(false);
  const [reportError, setReportError] = useState("");

  const [actionLoading, setActionLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const syncFormState = (t: Task) => {
    setProgressNote(t.progressNote ?? "");
    setSubmissionUrl(t.submissionUrl ?? "");
  };

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  useEffect(() => {
    if (!task) return;
    const prefs = getUserUiPref(task.assignee);
    setAssigneeColor(prefs.avatarColor);
    setAssigneeAvatarUrl(prefs.avatarUrl ?? "");
    setTaskMeta(getTaskUiMeta(task.id));
  }, [task, avatarTick, editOpen]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    setNotFound(false);

    if (!Number.isInteger(numericId) || numericId <= 0) {
      try {
        const currentUser = await getMe();
        setMe(currentUser);
      } catch {
        router.replace("/login");
        return;
      }
      setNotFound(true);
      setLoading(false);
      return;
    }

    try {
      const currentUser = await getMe();
      setMe(currentUser);

      const loadedTask = await getTask(numericId);
      setTask(loadedTask);
      syncFormState(loadedTask);

      if (currentUser.role === "admin") {
        try {
          const list = await getUsers();
          setUsers(list);
        } catch {
          setUsers([]);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tải công việc";
      if (/chưa đăng nhập|phiên đăng nhập|401/i.test(message)) {
        router.replace("/login");
        return;
      }
      if (/không tìm thấy|404/i.test(message)) {
        setNotFound(true);
      } else {
        setLoadError(message);
      }
    } finally {
      setLoading(false);
    }
  }, [numericId, router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  const isAdmin = me?.role === "admin";
  const isAssignee = Boolean(me && task && me.username === task.assignee);
  const canWork = isAdmin || isAssignee;

  const getDisplayName = (username: string) => {
    if (me && me.username === username) return me.displayName;
    const found = users.find((u) => u.username === username);
    return found?.displayName ?? username;
  };

  const applyTaskUpdate = (updated: Task, toastTitle: string) => {
    setTask(updated);
    syncFormState(updated);
    addToast({ title: toastTitle, variant: "success" });
  };

  const handleStartTask = async () => {
    if (!task) return;
    setActionLoading(true);
    setReportError("");
    try {
      const updated = await updateTask(task.id, { status: "Đang làm" });
      applyTaskUpdate(updated, "Đã bắt đầu thực hiện công việc");
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Không thể cập nhật trạng thái");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setReportError("");
    setSavingReport(true);
    try {
      const updated = await updateTask(task.id, {
        progressNote: progressNote.trim(),
        submissionUrl: submissionUrl.trim(),
      });
      applyTaskUpdate(updated, "Đã lưu ghi chú và link nộp");
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Không thể lưu cập nhật");
    } finally {
      setSavingReport(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!task) return;
    const cleanUrl = submissionUrl.trim();
    if (!cleanUrl) {
      setReportError("Vui lòng nhập link nộp bài trước khi gửi kiểm tra");
      return;
    }
    setActionLoading(true);
    setReportError("");
    try {
      const updated = await updateTask(task.id, {
        progressNote: progressNote.trim(),
        submissionUrl: cleanUrl,
        status: "Chờ kiểm tra",
      });
      applyTaskUpdate(updated, "Đã gửi công việc để admin kiểm tra");
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Không thể gửi kiểm tra");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReviewDecision = async (nextStatus: "Hoàn thành" | "Đang làm") => {
    if (!task) return;
    setActionLoading(true);
    setReportError("");
    try {
      const updated = await updateTask(task.id, { status: nextStatus });
      applyTaskUpdate(
        updated,
        nextStatus === "Hoàn thành" ? "Đã duyệt hoàn thành công việc" : "Đã trả lại công việc"
      );
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Không thể cập nhật trạng thái");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    setDeleting(true);
    try {
      await deleteTask(task.id);
      addToast({ title: `Đã xóa công việc #${task.id}`, variant: "info" });
      setDeleteOpen(false);
      router.push("/");
    } catch (err) {
      addToast({
        title: "Không thể xóa công việc",
        description: err instanceof Error ? err.message : "Vui lòng thử lại",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center px-4">
        <div className="soft-card flex items-center gap-3 rounded-2xl px-6 py-4 text-sm text-ink-secondary">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand-accent)] border-t-transparent"
            aria-hidden="true"
          />
          <span>Đang tải...</span>
        </div>
      </div>
    );
  }

  if (!me) return null;

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-1 flex-col">
        <Header user={me} onLogout={handleLogout} />
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12">
          <div className="w-full">
            <EmptyState
              title="Không tìm thấy"
              description="Công việc bạn đang mở không tồn tại hoặc đã bị xóa"
              action={
                <Link href="/">
                  <ActionButton variant="primary">
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                    Quay lại trang chủ
                  </ActionButton>
                </Link>
              }
            />
          </div>
        </main>
      </div>
    );
  }

  if (loadError || !task) {
    return (
      <div className="flex min-h-screen flex-1 flex-col">
        <Header user={me} onLogout={handleLogout} />
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
          <div className="soft-card w-full space-y-4 rounded-2xl p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#e5484d]" strokeWidth={1.5} />
            <div className="space-y-1">
              <h1 className="text-lg font-medium text-ink-primary">Không thể tải công việc</h1>
              <p className="text-sm text-ink-secondary">{loadError || "Đã xảy ra lỗi"}</p>
            </div>
            <div className="flex justify-center gap-2">
              <ActionButton variant="primary" onClick={() => void loadData()}>
                Thử lại
              </ActionButton>
              <Link href="/">
                <ActionButton variant="secondary">Về trang chủ</ActionButton>
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const overdue = nowMs > 0 && isTaskOverdue(task, nowMs);
  const hasSafeLink = Boolean(task.submissionUrl && isSafeHttpUrl(task.submissionUrl));
  const assigneeDisplay = getDisplayName(task.assignee);

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex min-h-9 sm:min-h-0 items-center gap-2 text-sm text-ink-secondary transition-colors hover:text-ink-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Quay lại trang chủ
          </Link>
          <TaskCodeChip id={task.id} code={taskMeta.code} />
        </div>

        {/* Main Task Overview Card */}
        <section className="soft-card animate-fade-up space-y-5 rounded-2xl p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <TaskStatusBadge status={task.status} overdue={overdue} />
              </div>
              <h1 className="text-2xl font-medium leading-snug text-ink-primary">
                {task.title}
              </h1>
              {taskMeta.description && (
                <p className="max-w-3xl text-sm leading-relaxed text-ink-secondary">
                  {taskMeta.description}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {canWork && task.status === "Đã giao" && (
                <ActionButton
                  variant="primary"
                  size="sm"
                  loading={actionLoading}
                  onClick={handleStartTask}
                >
                  <Play className="h-4 w-4" strokeWidth={1.5} />
                  Bắt đầu làm
                </ActionButton>
              )}

              {canWork && task.status === "Đang làm" && (
                <ActionButton
                  variant="primary"
                  size="sm"
                  loading={actionLoading}
                  onClick={handleSubmitReview}
                >
                  <Send className="h-4 w-4" strokeWidth={1.5} />
                  Gửi kiểm tra
                </ActionButton>
              )}

              {isAdmin && task.status === "Chờ kiểm tra" && (
                <>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    loading={actionLoading}
                    onClick={() => void handleReviewDecision("Hoàn thành")}
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                    Duyệt hoàn thành
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    loading={actionLoading}
                    onClick={() => void handleReviewDecision("Đang làm")}
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                    Trả lại làm tiếp
                  </ActionButton>
                </>
              )}

              {isAdmin && (
                <>
                  <ActionButton variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                    <Edit3 className="h-4 w-4" strokeWidth={1.5} />
                    Chỉnh sửa
                  </ActionButton>
                  <ActionButton variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    Xóa task
                  </ActionButton>
                </>
              )}
            </div>
          </div>

          <CountdownBar
            deadlineISO={task.deadline}
            createdAtISO={task.createdAt}
            isCompleted={task.status === "Hoàn thành"}
            label="Deadline công việc"
            compact
          />

          <div className="border-hairline grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">Người nhận</p>
              <div className="border-hairline bg-raised inline-flex items-center gap-2.5 rounded-lg border px-3 py-2">
                <Avatar
                  name={assigneeDisplay}
                  color={assigneeColor}
                  avatarUrl={assigneeAvatarUrl || undefined}
                  size="sm"
                />
                <div className="leading-tight">
                  <p className="text-xs font-medium text-ink-primary">{assigneeDisplay}</p>
                  <p className="font-mono text-xs text-ink-muted">@{task.assignee}</p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-ink-muted">
              <p>
                Người giao: <span className="font-mono text-ink-secondary">@{task.createdBy}</span>
              </p>
              <p>
                Ngày tạo:{" "}
                <span className="tabular-nums text-ink-secondary">
                  {formatDeadlineVN(task.createdAt)}
                </span>
              </p>
              <p>
                Hạn chót:{" "}
                <span className="tabular-nums text-ink-secondary">
                  {formatDeadlineVN(task.deadline)}
                </span>
              </p>
            </div>
          </div>

          <div className="border-hairline space-y-3 border-t pt-4">
            <div>
              <p className="text-xs font-medium text-ink-muted">Ghi chú tiến độ hiện tại</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink-primary">
                {task.progressNote || "Chưa có ghi chú tiến độ"}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-ink-muted">Link nộp bài</p>
              {task.submissionUrl ? (
                hasSafeLink ? (
                  <a
                    href={task.submissionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border-hairline bg-raised hover:border-strong-token text-accent-brand mt-1.5 inline-flex min-h-9 max-w-full min-w-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span className="min-w-0 truncate">{task.submissionUrl}</span>
                  </a>
                ) : (
                  <p className="mt-1 break-all text-sm text-ink-secondary">
                    {task.submissionUrl}{" "}
                    <span className="text-xs text-ink-muted">
                      (chỉ mở liên kết bắt đầu bằng http:// hoặc https://)
                    </span>
                  </p>
                )
              ) : (
                <p className="mt-1 text-sm text-ink-muted">Chưa có link nộp bài</p>
              )}
            </div>
          </div>
        </section>

        {/* Report & Progress Submission Card */}
        {canWork ? (
          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-medium text-ink-primary">
                Nộp báo cáo & cập nhật tiến độ
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Đính kèm link Drive, Figma, GitHub và ghi chú tiến độ trước khi gửi kiểm tra
              </p>
            </div>

            <form onSubmit={handleSaveReport} className="soft-card space-y-4 rounded-2xl p-5" noValidate>
              <div>
                <label
                  htmlFor="task-submission-url"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Link nộp bài
                </label>
                <div className="relative">
                  <Link2
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                  />
                  <input
                    id="task-submission-url"
                    name="submissionUrl"
                    type="url"
                    value={submissionUrl}
                    onChange={(e) => setSubmissionUrl(e.target.value)}
                    placeholder="https://www.figma.com/file/..."
                    className="input-field h-10 w-full rounded-lg pl-9 pr-3 text-sm"
                    disabled={savingReport || actionLoading}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="task-progress-note"
                  className="mb-2 block text-xs font-medium text-ink-secondary"
                >
                  Ghi chú báo cáo
                </label>
                <textarea
                  id="task-progress-note"
                  name="progressNote"
                  rows={3}
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="Tóm tắt phần đã xong hoặc vướng mắc cần hỗ trợ"
                  className="input-field w-full resize-y rounded-lg px-3 py-2 text-sm"
                  disabled={savingReport || actionLoading}
                />
              </div>

              {reportError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{reportError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <ActionButton
                  type="submit"
                  variant="secondary"
                  loading={savingReport}
                  disabled={actionLoading}
                >
                  <Save className="h-4 w-4" strokeWidth={1.5} />
                  Lưu
                </ActionButton>
                {task.status === "Đang làm" && (
                  <ActionButton
                    type="button"
                    variant="primary"
                    loading={actionLoading}
                    disabled={savingReport}
                    onClick={handleSubmitReview}
                  >
                    <Send className="h-4 w-4" strokeWidth={1.5} />
                    Gửi kiểm tra
                  </ActionButton>
                )}
              </div>
            </form>
          </section>
        ) : (
          <section className="soft-card rounded-2xl p-5 text-sm text-ink-secondary">
            Bạn đang xem công việc ở chế độ chỉ đọc. Chỉ người nhận (@{task.assignee}) hoặc admin mới
            có thể cập nhật tiến độ và gửi bài.
          </section>
        )}
      </main>

      {isAdmin && (
        <>
          <TaskFormModal
            open={editOpen}
            onClose={() => setEditOpen(false)}
            mode="edit"
            users={users}
            initialTask={task}
            onSaved={(updated) => {
              setTask(updated);
              syncFormState(updated);
            }}
          />

          <ConfirmDeleteModal
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            onConfirm={handleDelete}
            itemName={`#${task.id} ${task.title}`}
            loading={deleting}
          />
        </>
      )}
    </div>
  );
}
