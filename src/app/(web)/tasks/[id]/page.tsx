"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Play,
  RotateCcw,
  Save,
  Send,
  Trash2,
  UserRound,
} from "lucide-react";
import type { Task, TaskStatus, User } from "@/contracts/types";
import { deleteTask, getMe, getTask, getUsers, logout, updateTask } from "@/components/api";
import {
  formatDeadlineVN,
  isSafeHttpUrl,
  isTaskOverdue,
  parseIsoToDateTimeParts,
  toVietnamDeadlineISO,
} from "@/components/profilePrefs";
import { useTheme } from "@/components/ThemeContext";
import { Header } from "@/components/Header";
import { DeadlinePicker } from "@/components/DeadlinePicker";
import { TaskStatusBadge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";
import { ConfirmDeleteModal } from "@/components/ui/ConfirmDeleteModal";
import { EmptyState } from "@/components/ui/EmptyState";

const ALL_STATUSES: TaskStatus[] = ["Đã giao", "Đang làm", "Chờ kiểm tra", "Hoàn thành"];

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addToast } = useTheme();

  const rawId = params?.id ?? "";
  const numericId = /^\d+$/.test(rawId) ? Number(rawId) : NaN;

  const [me, setMe] = useState<User | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [nowMs, setNowMs] = useState(0);

  const [progressNote, setProgressNote] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [savingReport, setSavingReport] = useState(false);
  const [reportError, setReportError] = useState("");

  const [editTitle, setEditTitle] = useState("");
  const [editAssignee, setEditAssignee] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("23:59");
  const [editStatus, setEditStatus] = useState<TaskStatus>("Đã giao");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  const [actionLoading, setActionLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const syncFormState = (t: Task) => {
    setProgressNote(t.progressNote ?? "");
    setSubmissionUrl(t.submissionUrl ?? "");
    setEditTitle(t.title);
    setEditAssignee(t.assignee);
    const parts = parseIsoToDateTimeParts(t.deadline);
    setEditDate(parts.date);
    setEditTime(parts.time);
    setEditStatus(t.status);
  };

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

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

  const handleAdminEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setEditError("");
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setEditError("Vui lòng nhập tên công việc");
      return;
    }
    if (editStatus === "Chờ kiểm tra" && !submissionUrl.trim() && !task.submissionUrl.trim()) {
      setEditError("Cần có link nộp trước khi chuyển sang Chờ kiểm tra");
      return;
    }

    const nextDeadline = toVietnamDeadlineISO(editDate, editTime);
    setSavingEdit(true);
    try {
      const updated = await updateTask(task.id, {
        title: cleanTitle,
        assignee: editAssignee,
        deadline: nextDeadline,
        status: editStatus,
      });
      applyTaskUpdate(updated, "Đã cập nhật thông tin công việc");
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Không thể lưu thay đổi");
    } finally {
      setSavingEdit(false);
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

  if (!me) {
    return null;
  }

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

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <Header user={me} onLogout={handleLogout} />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            Quay lại trang chủ
          </Link>

          {isAdmin && (
            <ActionButton variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Xóa task
            </ActionButton>
          )}
        </div>

        <section className="soft-card animate-fade-up space-y-5 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="keycap-code inline-flex h-7 items-center rounded-md px-2.5 font-mono text-xs font-medium tabular-nums text-ink-primary">
              #{task.id}
            </span>
            <TaskStatusBadge status={task.status} overdue={overdue} />
          </div>

          {overdue && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 px-4 py-3 text-xs text-[#991b1b] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Công việc này đã quá hạn chót và chưa được duyệt hoàn thành</span>
            </div>
          )}

          <h1 className="text-xl font-medium leading-snug text-ink-primary sm:text-2xl">
            {task.title}
          </h1>

          <div className="border-hairline grid grid-cols-1 gap-4 border-t pt-4 text-sm sm:grid-cols-2">
            <div className="flex items-center gap-2.5 text-ink-secondary">
              <UserRound className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
              <span>
                Người nhận:{" "}
                <strong className="font-medium text-ink-primary">
                  {getDisplayName(task.assignee)}
                </strong>{" "}
                <span className="text-ink-muted">@{task.assignee}</span>
              </span>
            </div>

            <div className="flex items-center gap-2.5 text-ink-secondary">
              <CalendarClock className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.5} />
              <span>
                Hạn chót:{" "}
                <strong className="font-medium tabular-nums text-ink-primary">
                  {formatDeadlineVN(task.deadline)}
                </strong>
              </span>
            </div>

            <div className="text-xs text-ink-muted">
              Người giao: <span className="text-ink-secondary">@{task.createdBy}</span>
            </div>

            <div className="text-xs text-ink-muted">
              Ngày tạo:{" "}
              <span className="tabular-nums text-ink-secondary">
                {formatDeadlineVN(task.createdAt)}
              </span>
            </div>
          </div>

          <div className="border-hairline space-y-3 border-t pt-4">
            <div>
              <p className="text-xs font-medium text-ink-muted">Ghi chú tiến độ</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-ink-primary">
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
                    className="text-accent-brand mt-1 inline-flex max-w-full items-center gap-1.5 break-all text-sm font-medium hover:underline"
                  >
                    <span>{task.submissionUrl}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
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

          {canWork && (
            <div className="border-hairline flex flex-wrap gap-2 border-t pt-4">
              {task.status === "Đã giao" && (
                <ActionButton variant="primary" loading={actionLoading} onClick={handleStartTask}>
                  <Play className="h-4 w-4" strokeWidth={1.5} />
                  Bắt đầu làm
                </ActionButton>
              )}

              {task.status === "Đang làm" && (
                <ActionButton variant="primary" loading={actionLoading} onClick={handleSubmitReview}>
                  <Send className="h-4 w-4" strokeWidth={1.5} />
                  Gửi kiểm tra
                </ActionButton>
              )}

              {isAdmin && task.status === "Chờ kiểm tra" && (
                <>
                  <ActionButton
                    variant="primary"
                    loading={actionLoading}
                    onClick={() => void handleReviewDecision("Hoàn thành")}
                  >
                    <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
                    Duyệt hoàn thành
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    loading={actionLoading}
                    onClick={() => void handleReviewDecision("Đang làm")}
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                    Trả lại làm tiếp
                  </ActionButton>
                </>
              )}
            </div>
          )}
        </section>

        {canWork ? (
          <section className="soft-card space-y-4 rounded-2xl p-6">
            <div>
              <h2 className="text-base font-medium text-ink-primary">Cập nhật tiến độ & nộp bài</h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Cần điền link nộp hợp lệ trước khi gửi admin kiểm tra
              </p>
            </div>

            <form onSubmit={handleSaveReport} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="task-progress-note"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Ghi chú tiến độ
                </label>
                <textarea
                  id="task-progress-note"
                  name="progressNote"
                  rows={4}
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="Mô tả những gì đã làm hoặc khó khăn đang gặp..."
                  className="input-field w-full resize-y rounded-lg px-3.5 py-2.5 text-sm"
                  disabled={savingReport}
                />
              </div>

              <div>
                <label
                  htmlFor="task-submission-url"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Link nộp bài (Google Drive, Figma, GitHub...)
                </label>
                <input
                  id="task-submission-url"
                  name="submissionUrl"
                  type="url"
                  value={submissionUrl}
                  onChange={(e) => setSubmissionUrl(e.target.value)}
                  placeholder="https://..."
                  className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                  disabled={savingReport}
                />
              </div>

              {reportError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2.5 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{reportError}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <ActionButton type="submit" variant="secondary" loading={savingReport}>
                  <Save className="h-4 w-4" strokeWidth={1.5} />
                  Lưu
                </ActionButton>
              </div>
            </form>
          </section>
        ) : (
          <section className="soft-card rounded-2xl p-5 text-sm text-ink-secondary">
            Bạn đang xem công việc ở chế độ chỉ đọc. Chỉ người nhận (@{task.assignee}) hoặc admin mới
            có thể cập nhật tiến độ và gửi bài.
          </section>
        )}

        {isAdmin && (
          <section className="soft-card space-y-4 rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <Pencil className="text-accent-brand h-4 w-4" strokeWidth={1.5} />
              <h2 className="text-base font-medium text-ink-primary">Chỉnh sửa thông tin (Admin)</h2>
            </div>

            <form onSubmit={handleAdminEdit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="edit-task-title"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Tên công việc
                </label>
                <input
                  id="edit-task-title"
                  name="editTitle"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                  disabled={savingEdit}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-task-assignee"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Người nhận
                  </label>
                  <select
                    id="edit-task-assignee"
                    name="editAssignee"
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                    disabled={savingEdit}
                  >
                    {users.length === 0 ? (
                      <option value={task.assignee}>@{task.assignee}</option>
                    ) : (
                      users.map((u) => (
                        <option key={u.id} value={u.username}>
                          {u.displayName} (@{u.username})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-task-status"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Trạng thái
                  </label>
                  <select
                    id="edit-task-status"
                    name="editStatus"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                    className="input-field h-10 w-full rounded-lg px-3.5 text-sm"
                    disabled={savingEdit}
                  >
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <DeadlinePicker
                date={editDate}
                time={editTime}
                onDateChange={setEditDate}
                onTimeChange={setEditTime}
              />

              {editError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 px-3 py-2.5 text-xs text-[#b91c1c] dark:border-[#e5484d]/40 dark:bg-[#e5484d]/15 dark:text-[#fca5a5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex justify-end">
                <ActionButton type="submit" variant="primary" loading={savingEdit}>
                  <Save className="h-4 w-4" strokeWidth={1.5} />
                  Lưu thay đổi
                </ActionButton>
              </div>
            </form>
          </section>
        )}
      </main>

      <ConfirmDeleteModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        itemName={`#${task.id} ${task.title}`}
        loading={deleting}
      />
    </div>
  );
}
